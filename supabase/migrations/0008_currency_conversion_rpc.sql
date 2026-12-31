-- Atomic currency conversion RPC: converts all monetary records belonging
-- to the authenticated user using the caller-verified exchange rate.
-- SECURITY INVOKER ensures RLS and MFA AAL2 policies apply strictly.

create or replace function public.convert_user_currency(
  p_new_currency text,
  p_rate numeric
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_old_currency text;
  v_decimals integer;
  v_min_pos numeric;
  v_accounts integer := 0;
  v_transactions integer := 0;
  v_budgets integer := 0;
  v_recurring integer := 0;
  v_transfers integer := 0;
begin
  if v_user_id is null then
    raise exception 'Unauthorized';
  end if;

  if not public.has_valid_mfa_session() then
    raise exception 'Two-factor verification required';
  end if;

  if p_new_currency not in ('INR', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD') then
    raise exception 'Unsupported currency code: %', p_new_currency;
  end if;

  if p_rate is null or p_rate <= 0 or p_rate < 0.0001 or p_rate > 10000 then
    raise exception 'Invalid exchange rate';
  end if;

  select currency into v_old_currency
  from public.profiles
  where id = v_user_id
  for update;

  if v_old_currency is null then
    raise exception 'Profile not found';
  end if;

  if v_old_currency = p_new_currency then
    return jsonb_build_object(
      'converted', false,
      'from', v_old_currency,
      'to', p_new_currency,
      'rate', 1
    );
  end if;

  v_decimals := case when p_new_currency = 'JPY' then 0 else 2 end;
  v_min_pos := case when p_new_currency = 'JPY' then 1::numeric else 0.01::numeric end;

  update public.accounts
  set opening_balance = round(opening_balance * p_rate, v_decimals)
  where user_id = v_user_id;
  get diagnostics v_accounts = row_count;

  update public.transactions
  set amount = greatest(v_min_pos, round(amount * p_rate, v_decimals))
  where user_id = v_user_id;
  get diagnostics v_transactions = row_count;

  update public.budgets
  set amount_limit = greatest(v_min_pos, round(amount_limit * p_rate, v_decimals))
  where user_id = v_user_id;
  get diagnostics v_budgets = row_count;

  update public.recurring_transactions
  set amount = greatest(v_min_pos, round(amount * p_rate, v_decimals))
  where user_id = v_user_id;
  get diagnostics v_recurring = row_count;

  update public.transfers
  set amount = greatest(v_min_pos, round(amount * p_rate, v_decimals))
  where user_id = v_user_id;
  get diagnostics v_transfers = row_count;

  update public.profiles
  set currency = p_new_currency
  where id = v_user_id;

  return jsonb_build_object(
    'converted', true,
    'from', v_old_currency,
    'to', p_new_currency,
    'rate', p_rate,
    'accounts', v_accounts,
    'transactions', v_transactions,
    'budgets', v_budgets,
    'recurring', v_recurring,
    'transfers', v_transfers
  );
end;
$$;

revoke all on function public.convert_user_currency(text, numeric) from public, anon;
grant execute on function public.convert_user_currency(text, numeric) to authenticated;
