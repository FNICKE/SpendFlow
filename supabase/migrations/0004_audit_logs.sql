-- =============================================================================
-- 0004: Tamper-Evident Audit Logs for Super Admin
-- =============================================================================

-- 1. Audit Logs table (read-only to clients; populated strictly by DB triggers)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at
  on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_entity
  on public.audit_logs (entity_type, entity_id);
create index if not exists idx_audit_logs_actor
  on public.audit_logs (actor_id, created_at desc);

-- 2. Strict tamper-evident privileges & RLS (Super Admin SELECT only)
revoke all on public.audit_logs from anon;
revoke insert, update, delete on public.audit_logs from authenticated;

alter table public.audit_logs enable row level security;

drop policy if exists "Super admin can view audit logs" on public.audit_logs;
create policy "Super admin can view audit logs"
  on public.audit_logs for select
  to authenticated
  using (public.is_super_admin());

-- 3. Trigger function to automatically log INSERT / UPDATE / DELETE
create or replace function public.log_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_actor_email text;
  v_old jsonb;
  v_new jsonb;
  v_row jsonb;
  v_entity_id uuid;
  v_summary text;
  v_verb text;
begin
  v_actor_id := auth.uid();

  if tg_op = 'INSERT' then
    v_old := null;
    v_new := to_jsonb(new);
    v_row := v_new;
    v_verb := 'Created';
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_row := v_new;
    v_verb := 'Updated';
  else
    v_old := to_jsonb(old);
    v_new := null;
    v_row := v_old;
    v_verb := 'Deleted';
  end if;

  if v_actor_id is not null then
    select p.email into v_actor_email
    from public.profiles p
    where p.id = v_actor_id;
  end if;

  if v_actor_email is null and tg_table_name = 'profiles' then
    v_actor_email := v_row ->> 'email';
  end if;

  v_entity_id := nullif(v_row ->> 'id', '')::uuid;

  v_summary := case tg_table_name
    when 'transactions' then
      format(
        '%s %s transaction (%s)%s',
        v_verb,
        coalesce(v_row ->> 'type', 'entry'),
        coalesce(v_row ->> 'amount', '0'),
        case
          when coalesce(v_row ->> 'description', '') <> ''
            then ' — ' || left(v_row ->> 'description', 80)
          else ''
        end
      )
    when 'accounts' then
      format(
        '%s account "%s" (%s)',
        v_verb,
        coalesce(v_row ->> 'name', 'Account'),
        coalesce(v_row ->> 'type', 'unknown')
      )
    when 'categories' then
      format(
        '%s %s category "%s"',
        v_verb,
        coalesce(v_row ->> 'type', ''),
        coalesce(v_row ->> 'name', 'Category')
      )
    when 'budgets' then
      format(
        '%s budget limit %s for %s',
        v_verb,
        coalesce(v_row ->> 'amount_limit', '0'),
        left(coalesce(v_row ->> 'month', ''), 7)
      )
    when 'recurring_transactions' then
      format(
        '%s recurring %s "%s" (%s, %s)',
        v_verb,
        coalesce(v_row ->> 'type', 'entry'),
        left(coalesce(v_row ->> 'description', 'Rule'), 60),
        coalesce(v_row ->> 'frequency', ''),
        coalesce(v_row ->> 'amount', '0')
      )
    when 'transfers' then
      format(
        '%s internal transfer of %s on %s',
        v_verb,
        coalesce(v_row ->> 'amount', '0'),
        coalesce(v_row ->> 'transfer_date', '')
      )
    when 'profiles' then
      case
        when tg_op = 'UPDATE' and (v_old ->> 'role') is distinct from (v_new ->> 'role') then
          format(
            'Changed role for %s from %s to %s',
            coalesce(v_new ->> 'email', v_new ->> 'full_name', 'user'),
            coalesce(v_old ->> 'role', 'user'),
            coalesce(v_new ->> 'role', 'user')
          )
        else
          format(
            '%s profile for %s',
            v_verb,
            coalesce(v_row ->> 'email', v_row ->> 'full_name', 'user')
          )
      end
    else
      format('%s %s record', v_verb, tg_table_name)
  end;

  insert into public.audit_logs (
    actor_id,
    actor_email,
    action,
    entity_type,
    entity_id,
    summary,
    old_data,
    new_data
  )
  values (
    v_actor_id,
    v_actor_email,
    tg_op,
    tg_table_name,
    v_entity_id,
    v_summary,
    v_old,
    v_new
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke execute on function public.log_audit_event() from public, anon, authenticated;

-- 4. Attach triggers to all domain tables
drop trigger if exists trg_audit_profiles on public.profiles;
create trigger trg_audit_profiles
  after insert or update or delete on public.profiles
  for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_accounts on public.accounts;
create trigger trg_audit_accounts
  after insert or update or delete on public.accounts
  for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_categories on public.categories;
create trigger trg_audit_categories
  after insert or update or delete on public.categories
  for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_transactions on public.transactions;
create trigger trg_audit_transactions
  after insert or update or delete on public.transactions
  for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_budgets on public.budgets;
create trigger trg_audit_budgets
  after insert or update or delete on public.budgets
  for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_recurring on public.recurring_transactions;
create trigger trg_audit_recurring
  after insert or update or delete on public.recurring_transactions
  for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_transfers on public.transfers;
create trigger trg_audit_transfers
  after insert or update or delete on public.transfers
  for each row execute function public.log_audit_event();
