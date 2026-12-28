-- =============================================================================
-- 0003: Recurring Transactions & Account-to-Account Transfers
-- =============================================================================

-- 1. Recurring Transactions (Rent, Salary, Subscriptions, EMIs, SIPs)
create table if not exists public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12, 2) not null check (amount > 0),
  description text not null,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  next_run_date date not null default current_date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recurring_user_next_run
  on public.recurring_transactions (user_id, is_active, next_run_date);

drop trigger if exists trg_recurring_updated_at on public.recurring_transactions;
create trigger trg_recurring_updated_at
  before update on public.recurring_transactions
  for each row execute function public.set_updated_at();

-- 2. Account-to-Account Transfers (not counted as income/expense)
create table if not exists public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_account_id uuid not null references public.accounts(id) on delete restrict,
  to_account_id uuid not null references public.accounts(id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  transfer_date date not null default current_date,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);

create index if not exists idx_transfers_user_date
  on public.transfers (user_id, transfer_date desc);

drop trigger if exists trg_transfers_updated_at on public.transfers;
create trigger trg_transfers_updated_at
  before update on public.transfers
  for each row execute function public.set_updated_at();

-- 3. Defense-in-depth: revoke anonymous privileges & enable RLS
revoke all on public.recurring_transactions from anon;
revoke all on public.transfers from anon;

alter table public.recurring_transactions enable row level security;
alter table public.transfers enable row level security;

-- Recurring transactions policies
drop policy if exists "Users and super admin can view recurring" on public.recurring_transactions;
create policy "Users and super admin can view recurring"
  on public.recurring_transactions for select
  to authenticated
  using (auth.uid() = user_id or public.is_super_admin());

drop policy if exists "Users can insert own recurring" on public.recurring_transactions;
create policy "Users can insert own recurring"
  on public.recurring_transactions for insert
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

drop policy if exists "Users can update own recurring" on public.recurring_transactions;
create policy "Users can update own recurring"
  on public.recurring_transactions for update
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

drop policy if exists "Users can delete own recurring" on public.recurring_transactions;
create policy "Users can delete own recurring"
  on public.recurring_transactions for delete
  to authenticated
  using (auth.uid() = user_id);

-- Transfers policies
drop policy if exists "Users and super admin can view transfers" on public.transfers;
create policy "Users and super admin can view transfers"
  on public.transfers for select
  to authenticated
  using (auth.uid() = user_id or public.is_super_admin());

drop policy if exists "Users can insert own transfers" on public.transfers;
create policy "Users can insert own transfers"
  on public.transfers for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and from_account_id <> to_account_id
    and exists (
      select 1 from public.accounts a
      where a.id = from_account_id and a.user_id = auth.uid()
    )
    and exists (
      select 1 from public.accounts a
      where a.id = to_account_id and a.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own transfers" on public.transfers;
create policy "Users can update own transfers"
  on public.transfers for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and from_account_id <> to_account_id
    and exists (
      select 1 from public.accounts a
      where a.id = from_account_id and a.user_id = auth.uid()
    )
    and exists (
      select 1 from public.accounts a
      where a.id = to_account_id and a.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own transfers" on public.transfers;
create policy "Users can delete own transfers"
  on public.transfers for delete
  to authenticated
  using (auth.uid() = user_id);
