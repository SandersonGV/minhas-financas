-- Minhas Finanças - Schema Inicial
-- Execute este SQL no SQL Editor do Supabase Dashboard

-- ============================================
-- PROFILES (estende auth.users)
-- ============================================
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Usuário pode ver próprio perfil"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Usuário pode atualizar próprio perfil"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)));
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================
-- GROUPS
-- ============================================
create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_by  uuid not null references public.profiles(id),
  created_at  timestamptz not null default now()
);

alter table public.groups enable row level security;

create policy "Usuário autenticado pode criar grupo"
  on public.groups for insert
  with check (auth.role() = 'authenticated');

-- ============================================
-- GROUP MEMBERS
-- ============================================
create table if not exists public.group_members (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups(id) on delete cascade,
  member_id   uuid not null references public.profiles(id),
  role        text not null default 'member' check (role in ('owner', 'member')),
  joined_at   timestamptz not null default now(),
  unique(group_id, member_id)
);

alter table public.group_members enable row level security;

create policy "Membro pode ver grupo"
  on public.groups for select
  using (exists (
    select 1 from public.group_members where group_id = id and member_id = auth.uid()
  ));

create policy "Criador pode atualizar grupo"
  on public.groups for update
  using (created_by = auth.uid());

create policy "Usuário pode ver próprias associações"
  on public.group_members for select
  using (member_id = auth.uid());

create policy "Membro pode ver membros do grupo"
  on public.group_members for select
  using (exists (
    select 1 from public.group_members gm where gm.group_id = group_id and gm.member_id = auth.uid()
  ));

-- ============================================
-- INVITES
-- ============================================
create table if not exists public.invites (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups(id) on delete cascade,
  created_by  uuid not null references public.profiles(id),
  token       text not null unique,
  email       text,
  expires_at  timestamptz not null default (now() + interval '7 days'),
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);

alter table public.invites enable row level security;

create policy "Membro pode ver convites do grupo"
  on public.invites for select
  using (exists (
    select 1 from public.group_members where group_id = invites.group_id and member_id = auth.uid()
  ));

-- ============================================
-- EXPENSES
-- ============================================
create table if not exists public.expenses (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups(id) on delete cascade,
  created_by    uuid not null references public.profiles(id),
  name          text not null,
  expense_type  text not null check (expense_type in ('FIXED', 'SUBSCRIPTION', 'INSTALLMENT', 'VARIABLE')),
  start_month   text not null, -- YYYY-MM
  installments  int,
  archived_at   timestamptz,
  created_at    timestamptz not null default now()
);

alter table public.expenses enable row level security;

create policy "Membro pode ver despesas do grupo"
  on public.expenses for select
  using (exists (
    select 1 from public.group_members where group_id = expenses.group_id and member_id = auth.uid()
  ));

create policy "Membro pode criar despesa no grupo"
  on public.expenses for insert
  with check (exists (
    select 1 from public.group_members where group_id = expenses.group_id and member_id = auth.uid()
  ));

create policy "Membro pode atualizar despesa do grupo"
  on public.expenses for update
  using (exists (
    select 1 from public.group_members where group_id = expenses.group_id and member_id = auth.uid()
  ));

create policy "Membro pode deletar (arquivar) despesa do grupo"
  on public.expenses for delete
  using (exists (
    select 1 from public.group_members where group_id = expenses.group_id and member_id = auth.uid()
  ));

-- ============================================
-- EXPENSE VERSIONS (histórico de valor)
-- ============================================
create table if not exists public.expense_versions (
  id          uuid primary key default gen_random_uuid(),
  expense_id  uuid not null references public.expenses(id) on delete cascade,
  valid_from  text not null, -- YYYY-MM
  amount      bigint not null -- centavos
);

alter table public.expense_versions enable row level security;

create policy "Membro pode ver versões"
  on public.expense_versions for select
  using (exists (
    select 1 from public.expenses e
    join public.group_members gm on gm.group_id = e.group_id
    where e.id = expense_versions.expense_id and gm.member_id = auth.uid()
  ));

-- ============================================
-- EXPENSE SPLITS
-- ============================================
create table if not exists public.expense_splits (
  id          uuid primary key default gen_random_uuid(),
  expense_id  uuid not null references public.expenses(id) on delete cascade,
  member_id   uuid not null references public.group_members(id),
  percentage  real not null check (percentage > 0 and percentage <= 100)
);

alter table public.expense_splits enable row level security;

create policy "Membro pode ver splits"
  on public.expense_splits for select
  using (exists (
    select 1 from public.expenses e
    join public.group_members gm on gm.group_id = e.group_id
    where e.id = expense_splits.expense_id and gm.member_id = auth.uid()
  ));

-- ============================================
-- PAYMENTS
-- ============================================
create table if not exists public.payments (
  id              uuid primary key default gen_random_uuid(),
  expense_id      uuid not null references public.expenses(id) on delete cascade,
  member_id       uuid not null references public.group_members(id),
  reference_month text not null, -- YYYY-MM
  amount          bigint not null, -- centavos
  is_paid         bool not null default false,
  paid_at         timestamptz,
  unique(expense_id, member_id, reference_month)
);

alter table public.payments enable row level security;

create policy "Membro pode ver pagamentos do grupo"
  on public.payments for select
  using (exists (
    select 1 from public.expenses e
    join public.group_members gm on gm.group_id = e.group_id
    where e.id = payments.expense_id and gm.member_id = auth.uid()
  ));

create policy "Membro pode gerenciar próprio pagamento"
  on public.payments for insert
  with check (member_id in (
    select id from public.group_members where member_id = auth.uid()
  ));

create policy "Membro pode atualizar próprio pagamento"
  on public.payments for update
  using (member_id in (
    select id from public.group_members where member_id = auth.uid()
  ));

-- ============================================
-- INVESTMENT CONFIG
-- ============================================
create table if not exists public.investment_config (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id),
  monthly_contribution real not null default 2000
);

alter table public.investment_config enable row level security;

create policy "Usuário pode ver própria config"
  on public.investment_config for select
  using (auth.uid() = user_id);

create policy "Usuário pode inserir própria config"
  on public.investment_config for insert
  with check (auth.uid() = user_id);

create policy "Usuário pode atualizar própria config"
  on public.investment_config for update
  using (auth.uid() = user_id);

-- ============================================
-- INVESTMENT FIIs
-- ============================================
create table if not exists public.investment_fiis (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  ticker text not null,
  name text,
  allocation_pct real not null default 0,
  price real,
  dividend real,
  price_updated_at timestamptz,
  unique(user_id, ticker)
);

alter table public.investment_fiis enable row level security;

create policy "Usuário pode ver próprios FIIs"
  on public.investment_fiis for select
  using (auth.uid() = user_id);

create policy "Usuário pode inserir próprio FII"
  on public.investment_fiis for insert
  with check (auth.uid() = user_id);

create policy "Usuário pode atualizar próprio FII"
  on public.investment_fiis for update
  using (auth.uid() = user_id);

create policy "Usuário pode deletar próprio FII"
  on public.investment_fiis for delete
  using (auth.uid() = user_id);

-- ============================================
-- INVESTMENT HOLDINGS
-- ============================================
create table if not exists public.investment_holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  ticker text not null,
  shares real not null,
  price real not null,
  purchased_at date not null default current_date
);

alter table public.investment_holdings enable row level security;

create policy "Usuário pode ver próprios holdings"
  on public.investment_holdings for select
  using (auth.uid() = user_id);

create policy "Usuário pode inserir próprio holding"
  on public.investment_holdings for insert
  with check (auth.uid() = user_id);

create policy "Usuário pode deletar próprio holding"
  on public.investment_holdings for delete
  using (auth.uid() = user_id);

-- Grant table-level permissions to authenticated role
grant select, insert, update, delete on public.investment_config to authenticated;
grant select, insert, update, delete on public.investment_fiis to authenticated;
grant select, insert, update, delete on public.investment_holdings to authenticated;
