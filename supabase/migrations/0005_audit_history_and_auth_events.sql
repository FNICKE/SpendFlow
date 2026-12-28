-- =============================================================================
-- 0005: Full User History, Auth Lifecycle Logging & Target User Indexing
-- =============================================================================

-- 1. Add target_user_id so every event links cleanly to the affected user
alter table public.audit_logs
  add column if not exists target_user_id uuid references auth.users(id) on delete set null;

create index if not exists idx_audit_logs_target_user
  on public.audit_logs (target_user_id, created_at desc);

-- 2. Expand allowed actions to include auth/lifecycle events
alter table public.audit_logs
  drop constraint if exists audit_logs_action_check;

alter table public.audit_logs
  add constraint audit_logs_action_check
  check (
    action in (
      'INSERT',
      'UPDATE',
      'DELETE',
      'SIGN_UP',
      'SIGN_IN',
      'EMAIL_CONFIRMED',
      'PASSWORD_CHANGE',
      'AUTH_UPDATE'
    )
  );

-- 3. Update domain table trigger to populate target_user_id
create or replace function public.log_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_actor_email text;
  v_target_user_id uuid;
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

  v_entity_id := nullif(v_row ->> 'id', '')::uuid;

  if tg_table_name = 'profiles' then
    v_target_user_id := v_entity_id;
  else
    v_target_user_id := nullif(v_row ->> 'user_id', '')::uuid;
  end if;

  if v_actor_id is not null then
    select p.email into v_actor_email
    from public.profiles p
    where p.id = v_actor_id;
  end if;

  if v_actor_email is null and v_target_user_id is not null then
    select u.email into v_actor_email
    from auth.users u
    where u.id = v_target_user_id;
  end if;

  if v_actor_email is null and tg_table_name = 'profiles' then
    v_actor_email := v_row ->> 'email';
  end if;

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
    target_user_id,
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
    v_target_user_id,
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

-- 4. Auth lifecycle trigger on auth.users (NEVER logs password hashes or tokens!)
create or replace function public.log_auth_user_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_safe_old jsonb;
  v_safe_new jsonb;
begin
  if tg_op = 'INSERT' then
    v_safe_new := jsonb_build_object(
      'id', new.id,
      'email', new.email,
      'full_name', new.raw_user_meta_data ->> 'full_name',
      'email_confirmed_at', new.email_confirmed_at,
      'created_at', new.created_at
    );
    insert into public.audit_logs (
      actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data
    ) values (
      new.id, new.email, new.id, 'SIGN_UP', 'auth_users', new.id,
      format('User signed up: %s', coalesce(new.email, 'unknown')),
      null, v_safe_new
    );
    return new;
  end if;

  if tg_op = 'DELETE' then
    v_safe_old := jsonb_build_object(
      'id', old.id,
      'email', old.email,
      'full_name', old.raw_user_meta_data ->> 'full_name',
      'email_confirmed_at', old.email_confirmed_at,
      'last_sign_in_at', old.last_sign_in_at
    );
    insert into public.audit_logs (
      actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data
    ) values (
      auth.uid(), old.email, null, 'DELETE', 'auth_users', old.id,
      format('User account deleted: %s', coalesce(old.email, 'unknown')),
      v_safe_old, null
    );
    return old;
  end if;

  -- UPDATE events (only log meaningful lifecycle changes)
  v_safe_old := jsonb_build_object(
    'email', old.email,
    'email_confirmed_at', old.email_confirmed_at,
    'last_sign_in_at', old.last_sign_in_at
  );
  v_safe_new := jsonb_build_object(
    'email', new.email,
    'email_confirmed_at', new.email_confirmed_at,
    'last_sign_in_at', new.last_sign_in_at
  );

  if new.last_sign_in_at is distinct from old.last_sign_in_at and new.last_sign_in_at is not null then
    insert into public.audit_logs (
      actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data
    ) values (
      new.id, new.email, new.id, 'SIGN_IN', 'auth_users', new.id,
      format('User signed in: %s', coalesce(new.email, 'unknown')),
      v_safe_old, v_safe_new
    );
  end if;

  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    insert into public.audit_logs (
      actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data
    ) values (
      new.id, new.email, new.id, 'EMAIL_CONFIRMED', 'auth_users', new.id,
      format('Email verified: %s', coalesce(new.email, 'unknown')),
      v_safe_old, v_safe_new
    );
  end if;

  if new.encrypted_password is distinct from old.encrypted_password then
    insert into public.audit_logs (
      actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data
    ) values (
      coalesce(auth.uid(), new.id), new.email, new.id, 'PASSWORD_CHANGE', 'auth_users', new.id,
      format('Password updated: %s', coalesce(new.email, 'unknown')),
      jsonb_build_object('email', old.email),
      jsonb_build_object('email', new.email, 'password_changed', true)
    );
  end if;

  if new.email is distinct from old.email then
    insert into public.audit_logs (
      actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data
    ) values (
      coalesce(auth.uid(), new.id), new.email, new.id, 'AUTH_UPDATE', 'auth_users', new.id,
      format('Email changed from %s to %s', coalesce(old.email, 'none'), coalesce(new.email, 'none')),
      jsonb_build_object('email', old.email),
      jsonb_build_object('email', new.email)
    );
  end if;

  return new;
end;
$$;

revoke execute on function public.log_auth_user_event() from public, anon, authenticated;

drop trigger if exists trg_audit_auth_users on auth.users;
create trigger trg_audit_auth_users
  after insert or update or delete on auth.users
  for each row execute function public.log_auth_user_event();

-- 5. Backfill existing historical user data (idempotent)
-- 5a. Auth signup history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  u.id,
  u.email,
  u.id,
  'SIGN_UP',
  'auth_users',
  u.id,
  format('User signed up: %s', coalesce(u.email, 'unknown')),
  null,
  jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'full_name', u.raw_user_meta_data ->> 'full_name',
    'email_confirmed_at', u.email_confirmed_at,
    'created_at', u.created_at,
    'backfilled', true
  ),
  u.created_at
from auth.users u
where not exists (
  select 1 from public.audit_logs a
  where a.entity_type = 'auth_users' and a.entity_id = u.id and a.action = 'SIGN_UP'
);

-- 5b. Auth email confirmation history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  u.id,
  u.email,
  u.id,
  'EMAIL_CONFIRMED',
  'auth_users',
  u.id,
  format('Email verified: %s', coalesce(u.email, 'unknown')),
  null,
  jsonb_build_object('email', u.email, 'email_confirmed_at', u.email_confirmed_at, 'backfilled', true),
  u.email_confirmed_at
from auth.users u
where u.email_confirmed_at is not null
  and not exists (
    select 1 from public.audit_logs a
    where a.entity_type = 'auth_users' and a.entity_id = u.id and a.action = 'EMAIL_CONFIRMED'
  );

-- 5c. Last known sign-in history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  u.id,
  u.email,
  u.id,
  'SIGN_IN',
  'auth_users',
  u.id,
  format('Last recorded sign-in: %s', coalesce(u.email, 'unknown')),
  null,
  jsonb_build_object('email', u.email, 'last_sign_in_at', u.last_sign_in_at, 'backfilled', true),
  u.last_sign_in_at
from auth.users u
where u.last_sign_in_at is not null
  and not exists (
    select 1 from public.audit_logs a
    where a.entity_type = 'auth_users' and a.entity_id = u.id and a.action = 'SIGN_IN'
  );

-- 5d. Profiles history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  p.id,
  coalesce(p.email, u.email),
  p.id,
  'INSERT',
  'profiles',
  p.id,
  format('Created profile for %s (%s)', coalesce(p.email, p.full_name, 'user'), p.role),
  null,
  to_jsonb(p),
  p.created_at
from public.profiles p
left join auth.users u on u.id = p.id
where not exists (
  select 1 from public.audit_logs a
  where a.entity_type = 'profiles' and a.entity_id = p.id and a.action = 'INSERT'
);

-- 5e. Accounts history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  acc.user_id,
  u.email,
  acc.user_id,
  'INSERT',
  'accounts',
  acc.id,
  format('Created account "%s" (%s)', acc.name, acc.type),
  null,
  to_jsonb(acc),
  acc.created_at
from public.accounts acc
left join auth.users u on u.id = acc.user_id
where not exists (
  select 1 from public.audit_logs a
  where a.entity_type = 'accounts' and a.entity_id = acc.id and a.action = 'INSERT'
);

-- 5f. Categories history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  cat.user_id,
  u.email,
  cat.user_id,
  'INSERT',
  'categories',
  cat.id,
  format('Created %s category "%s"', cat.type, cat.name),
  null,
  to_jsonb(cat),
  cat.created_at
from public.categories cat
left join auth.users u on u.id = cat.user_id
where not exists (
  select 1 from public.audit_logs a
  where a.entity_type = 'categories' and a.entity_id = cat.id and a.action = 'INSERT'
);

-- 5g. Transactions history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  tx.user_id,
  u.email,
  tx.user_id,
  'INSERT',
  'transactions',
  tx.id,
  format('Created %s transaction (%s)%s', tx.type, tx.amount, case when coalesce(tx.description, '') <> '' then ' — ' || left(tx.description, 80) else '' end),
  null,
  to_jsonb(tx),
  tx.created_at
from public.transactions tx
left join auth.users u on u.id = tx.user_id
where not exists (
  select 1 from public.audit_logs a
  where a.entity_type = 'transactions' and a.entity_id = tx.id and a.action = 'INSERT'
);

-- 5h. Budgets history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  b.user_id,
  u.email,
  b.user_id,
  'INSERT',
  'budgets',
  b.id,
  format('Created budget limit %s for %s', b.amount_limit, left(b.month::text, 7)),
  null,
  to_jsonb(b),
  b.created_at
from public.budgets b
left join auth.users u on u.id = b.user_id
where not exists (
  select 1 from public.audit_logs a
  where a.entity_type = 'budgets' and a.entity_id = b.id and a.action = 'INSERT'
);

-- 5i. Recurring transactions history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  r.user_id,
  u.email,
  r.user_id,
  'INSERT',
  'recurring_transactions',
  r.id,
  format('Created recurring %s "%s" (%s, %s)', r.type, left(r.description, 60), r.frequency, r.amount),
  null,
  to_jsonb(r),
  r.created_at
from public.recurring_transactions r
left join auth.users u on u.id = r.user_id
where not exists (
  select 1 from public.audit_logs a
  where a.entity_type = 'recurring_transactions' and a.entity_id = r.id and a.action = 'INSERT'
);

-- 5j. Transfers history
insert into public.audit_logs (actor_id, actor_email, target_user_id, action, entity_type, entity_id, summary, old_data, new_data, created_at)
select
  tr.user_id,
  u.email,
  tr.user_id,
  'INSERT',
  'transfers',
  tr.id,
  format('Created internal transfer of %s on %s', tr.amount, tr.transfer_date),
  null,
  to_jsonb(tr),
  tr.created_at
from public.transfers tr
left join auth.users u on u.id = tr.user_id
where not exists (
  select 1 from public.audit_logs a
  where a.entity_type = 'transfers' and a.entity_id = tr.id and a.action = 'INSERT'
);
