-- =============================================================================
-- 0007: Exact SQL Aggregation RPCs & Atomic Recurring Posting
-- =============================================================================
-- All functions run as SECURITY INVOKER so existing RLS policies (including
-- restrictive MFA AAL2 enforcement) remain active. Every query also filters
-- explicitly by auth.uid() so super_admin accounts only aggregate their own
-- personal dashboard/reports data.

-- 1. Live account balances across ALL transactions & transfers (no 1,000-row cap)
create or replace function public.get_account_balances()
returns table (
  account_id uuid,
  tx_count bigint,
  current_balance numeric(14, 2)
)
language sql
stable
security invoker
set search_path = public
as $$
  with tx_agg as (
    select
      t.account_id,
      count(*)::bigint as tx_count,
      coalesce(
        sum(case when t.type = 'income' then t.amount else -t.amount end),
        0
      )::numeric(14, 2) as tx_net
    from public.transactions t
    where t.user_id = auth.uid()
      and public.has_valid_mfa_session()
    group by t.account_id
  ),
  tr_out as (
    select
      tr.from_account_id as account_id,
      coalesce(sum(tr.amount), 0)::numeric(14, 2) as out_total
    from public.transfers tr
    where tr.user_id = auth.uid()
      and public.has_valid_mfa_session()
    group by tr.from_account_id
  ),
  tr_in as (
    select
      tr.to_account_id as account_id,
      coalesce(sum(tr.amount), 0)::numeric(14, 2) as in_total
    from public.transfers tr
    where tr.user_id = auth.uid()
      and public.has_valid_mfa_session()
    group by tr.to_account_id
  )
  select
    a.id as account_id,
    coalesce(tx.tx_count, 0)::bigint as tx_count,
    (
      a.opening_balance
      + coalesce(tx.tx_net, 0)
      + coalesce(ti.in_total, 0)
      - coalesce(tro.out_total, 0)
    )::numeric(14, 2) as current_balance
  from public.accounts a
  left join tx_agg tx on tx.account_id = a.id
  left join tr_in ti on ti.account_id = a.id
  left join tr_out tro on tro.account_id = a.id
  where a.user_id = auth.uid()
    and public.has_valid_mfa_session();
$$;

revoke execute on function public.get_account_balances() from public, anon;
grant execute on function public.get_account_balances() to authenticated;

-- 2. Exact cycle-aware monthly/category totals (no 1,000-row cap)
create or replace function public.get_monthly_totals(
  p_start date,
  p_end date,
  p_cycle_start_day int default 1
)
returns table (
  cycle_key text,
  category_id uuid,
  type text,
  total_amount numeric(14, 2)
)
language sql
stable
security invoker
set search_path = public
as $$
  with params as (
    select least(28, greatest(1, coalesce(p_cycle_start_day, 1))) as cycle_day
  )
  select
    to_char(
      (
        date_trunc('month', t.transaction_date)
        + case
            when p.cycle_day > 1 and extract(day from t.transaction_date) >= p.cycle_day
              then interval '1 month'
            else interval '0 month'
          end
      )::date,
      'YYYY-MM'
    ) as cycle_key,
    t.category_id,
    t.type,
    coalesce(sum(t.amount), 0)::numeric(14, 2) as total_amount
  from public.transactions t
  cross join params p
  where t.user_id = auth.uid()
    and public.has_valid_mfa_session()
    and t.transaction_date between p_start and p_end
  group by 1, 2, 3;
$$;

revoke execute on function public.get_monthly_totals(date, date, int) from public, anon;
grant execute on function public.get_monthly_totals(date, date, int) to authenticated;

-- 3. Atomic recurring transaction posting (prevents duplicates on double-click/races)
create or replace function public.post_due_recurring_transactions(
  p_today date default current_date
)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := coalesce(p_today, current_date);
  v_rule record;
  v_run_date date;
  v_loops int;
  v_created int := 0;
begin
  if v_uid is null or not public.has_valid_mfa_session() then
    raise exception 'Unauthorized';
  end if;

  for v_rule in
    select *
    from public.recurring_transactions r
    where r.user_id = v_uid
      and r.is_active = true
      and r.next_run_date <= v_today
    order by r.next_run_date asc, r.id asc
    for update skip locked
  loop
    v_run_date := v_rule.next_run_date;
    v_loops := 0;

    while v_run_date <= v_today and v_loops < 12 loop
      insert into public.transactions (
        user_id,
        account_id,
        category_id,
        type,
        amount,
        transaction_date,
        description
      ) values (
        v_uid,
        v_rule.account_id,
        v_rule.category_id,
        v_rule.type,
        v_rule.amount,
        v_run_date,
        v_rule.description || ' (Recurring)'
      );

      v_run_date := case v_rule.frequency
        when 'daily' then v_run_date + interval '1 day'
        when 'weekly' then v_run_date + interval '7 days'
        when 'monthly' then v_run_date + interval '1 month'
        when 'yearly' then v_run_date + interval '1 year'
        else v_run_date + interval '1 month'
      end::date;

      v_loops := v_loops + 1;
      v_created := v_created + 1;
    end loop;

    update public.recurring_transactions
    set next_run_date = v_run_date
    where id = v_rule.id
      and user_id = v_uid;
  end loop;

  return v_created;
end;
$$;

revoke execute on function public.post_due_recurring_transactions(date) from public, anon;
grant execute on function public.post_due_recurring_transactions(date) to authenticated;
