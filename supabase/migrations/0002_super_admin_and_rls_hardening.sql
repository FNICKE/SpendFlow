-- =============================================================================
-- 0002: Super Admin RBAC + Strict Per-User Isolation & RLS Hardening
-- =============================================================================

-- 1. Add role & email columns to profiles
alter table public.profiles
  add column if not exists role text not null default 'user'
    check (role in ('user', 'super_admin'));

alter table public.profiles
  add column if not exists email text;

-- Backfill email from auth.users for any existing rows
update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id and (p.email is null or p.email <> u.email);

-- 2. Keep profiles.email populated on new signups
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, currency, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_user_meta_data ->> 'currency', ''), 'INR'),
    'user'
  )
  on conflict (id) do update
    set email = excluded.email;

  insert into public.accounts (user_id, name, type, opening_balance)
  values
    (new.id, 'Main Bank', 'bank', 0),
    (new.id, 'Cash Wallet', 'cash', 0)
  on conflict (user_id, name) do nothing;

  insert into public.categories (user_id, name, type, color, icon)
  values
    (new.id, 'Food & Dining', 'expense', '#f97316', 'utensils'),
    (new.id, 'Groceries', 'expense', '#22c55e', 'shopping-cart'),
    (new.id, 'Transport', 'expense', '#3b82f6', 'car'),
    (new.id, 'Rent & Housing', 'expense', '#8b5cf6', 'home'),
    (new.id, 'Utilities & Bills', 'expense', '#eab308', 'zap'),
    (new.id, 'Shopping', 'expense', '#ec4899', 'shopping-bag'),
    (new.id, 'Health', 'expense', '#ef4444', 'heart-pulse'),
    (new.id, 'Entertainment', 'expense', '#06b6d4', 'film'),
    (new.id, 'Salary', 'income', '#10b981', 'briefcase'),
    (new.id, 'Freelance', 'income', '#14b8a6', 'laptop'),
    (new.id, 'Investments', 'income', '#6366f1', 'trending-up'),
    (new.id, 'Other Income', 'income', '#64748b', 'plus-circle')
  on conflict (user_id, name, type) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Sync email changes from auth.users -> public.profiles
create or replace function public.handle_user_email_updated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set email = new.email
  where id = new.id;
  return new;
end;
$$;

revoke execute on function public.handle_user_email_updated() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function public.handle_user_email_updated();

-- 3. Super admin check helper (SECURITY DEFINER avoids RLS recursion)
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'super_admin'
  );
$$;

revoke execute on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

-- 4. Block self-promotion to super_admin & direct email spoofing
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('postgres', 'supabase_admin')
     and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    if new.role is distinct from old.role then
      raise exception 'Forbidden: cannot modify role';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Forbidden: email is managed by authentication';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_escalation on public.profiles;
create trigger trg_profiles_prevent_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- 5. Defense-in-depth: revoke anonymous table privileges
revoke all on public.profiles from anon;
revoke all on public.accounts from anon;
revoke all on public.categories from anon;
revoke all on public.transactions from anon;
revoke all on public.budgets from anon;

-- 6. Rebuild RLS Policies cleanly (strictly scoped TO authenticated)

-- profiles
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users and super admin can view profiles" on public.profiles;

create policy "Users and super admin can view profiles"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_super_admin());

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id and role = 'user');

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- accounts
drop policy if exists "Users manage own accounts" on public.accounts;
drop policy if exists "Users and super admin can view accounts" on public.accounts;
drop policy if exists "Users can insert own accounts" on public.accounts;
drop policy if exists "Users can update own accounts" on public.accounts;
drop policy if exists "Users can delete own accounts" on public.accounts;

create policy "Users and super admin can view accounts"
  on public.accounts for select
  to authenticated
  using (auth.uid() = user_id or public.is_super_admin());

create policy "Users can insert own accounts"
  on public.accounts for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update own accounts"
  on public.accounts for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own accounts"
  on public.accounts for delete
  to authenticated
  using (auth.uid() = user_id);

-- categories
drop policy if exists "Users manage own categories" on public.categories;
drop policy if exists "Users and super admin can view categories" on public.categories;
drop policy if exists "Users can insert own categories" on public.categories;
drop policy if exists "Users can update own categories" on public.categories;
drop policy if exists "Users can delete own categories" on public.categories;

create policy "Users and super admin can view categories"
  on public.categories for select
  to authenticated
  using (auth.uid() = user_id or public.is_super_admin());

create policy "Users can insert own categories"
  on public.categories for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update own categories"
  on public.categories for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own categories"
  on public.categories for delete
  to authenticated
  using (auth.uid() = user_id);

-- transactions (includes cross-user FK ownership checks!)
drop policy if exists "Users manage own transactions" on public.transactions;
drop policy if exists "Users and super admin can view transactions" on public.transactions;
drop policy if exists "Users can insert own transactions" on public.transactions;
drop policy if exists "Users can update own transactions" on public.transactions;
drop policy if exists "Users can delete own transactions" on public.transactions;

create policy "Users and super admin can view transactions"
  on public.transactions for select
  to authenticated
  using (auth.uid() = user_id or public.is_super_admin());

create policy "Users can insert own transactions"
  on public.transactions for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.accounts a
      where a.id = account_id and a.user_id = auth.uid()
    )
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  );

create policy "Users can update own transactions"
  on public.transactions for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.accounts a
      where a.id = account_id and a.user_id = auth.uid()
    )
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  );

create policy "Users can delete own transactions"
  on public.transactions for delete
  to authenticated
  using (auth.uid() = user_id);

-- budgets (includes cross-user category ownership check!)
drop policy if exists "Users manage own budgets" on public.budgets;
drop policy if exists "Users and super admin can view budgets" on public.budgets;
drop policy if exists "Users can insert own budgets" on public.budgets;
drop policy if exists "Users can update own budgets" on public.budgets;
drop policy if exists "Users can delete own budgets" on public.budgets;

create policy "Users and super admin can view budgets"
  on public.budgets for select
  to authenticated
  using (auth.uid() = user_id or public.is_super_admin());

create policy "Users can insert own budgets"
  on public.budgets for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    )
  );

create policy "Users can update own budgets"
  on public.budgets for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    )
  );

create policy "Users can delete own budgets"
  on public.budgets for delete
  to authenticated
  using (auth.uid() = user_id);

-- 7. Storage RLS Policies for `receipts` bucket
drop policy if exists "Users can view own receipts" on storage.objects;
drop policy if exists "Users and super admin can view receipts" on storage.objects;
drop policy if exists "Users can upload own receipts" on storage.objects;
drop policy if exists "Users can update own receipts" on storage.objects;
drop policy if exists "Users can delete own receipts" on storage.objects;

create policy "Users and super admin can view receipts"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'receipts'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_super_admin()
    )
  );

create policy "Users can upload own receipts"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update own receipts"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete own receipts"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- =============================================================================
-- To promote your real account to super_admin after signing up, run:
--   update public.profiles set role = 'super_admin' where email = 'you@gmail.com';
-- =============================================================================
