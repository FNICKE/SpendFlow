-- =============================================================================
-- 0006: Security Hardening (Restrictive MFA aal2 RLS + RPC Lockdown)
-- =============================================================================

-- 1. Close advisor warning: revoke public/anon/authenticated execute on rls_auto_enable
do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;

-- 2. Database-level MFA enforcement helper
-- Returns TRUE if the user has NO verified MFA factor,
-- OR if their current JWT has already passed AAL2 verification.
create or replace function public.has_valid_mfa_session()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    case
      when auth.uid() is null then false
      when not exists (
        select 1
        from auth.mfa_factors f
        where f.user_id = auth.uid()
          and f.status = 'verified'
      ) then true
      else coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    end;
$$;

revoke execute on function public.has_valid_mfa_session() from public, anon;
grant execute on function public.has_valid_mfa_session() to authenticated;

-- 3. Restrictive RLS policies requiring AAL2 when MFA is enrolled
-- (A RESTRICTIVE policy is AND'd with every permissive policy on the table.)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'accounts',
    'categories',
    'transactions',
    'budgets',
    'recurring_transactions',
    'transfers',
    'audit_logs'
  ]
  loop
    execute format('drop policy if exists "Require MFA AAL2 when enrolled" on public.%I', tbl);
    execute format(
      'create policy "Require MFA AAL2 when enrolled" on public.%I as restrictive for all to authenticated using (public.has_valid_mfa_session()) with check (public.has_valid_mfa_session())',
      tbl
    );
  end loop;
end;
$$;

-- 4. Restrictive MFA AAL2 policy on receipts storage bucket
drop policy if exists "Require MFA AAL2 for receipts" on storage.objects;
create policy "Require MFA AAL2 for receipts"
  on storage.objects as restrictive
  for all
  to authenticated
  using (bucket_id <> 'receipts' or public.has_valid_mfa_session())
  with check (bucket_id <> 'receipts' or public.has_valid_mfa_session());

-- 5. Defense-in-depth: validate receipt paths stay within user's own folder
drop policy if exists "Users can upload own receipts" on storage.objects;
create policy "Users can upload own receipts"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
    and position('..' in name) = 0
  );
