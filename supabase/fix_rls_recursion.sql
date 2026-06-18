-- Roda tudo no SQL Editor

-- =============================
-- 1. Function auxiliar (bypass RLS)
-- =============================
create or replace function public.user_is_group_member(target_group_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.group_members
    where group_id = target_group_id and member_id = auth.uid()
  );
$$;

-- =============================
-- 2. Dropar policies recursivas
-- =============================
drop policy if exists "Membro pode ver membros do grupo" on public.group_members;
drop policy if exists "Membro pode ver grupo" on public.groups;
drop policy if exists "Membro pode ver convites do grupo" on public.invites;
drop policy if exists "Membro pode ver despesas do grupo" on public.expenses;
drop policy if exists "Membro pode criar despesa no grupo" on public.expenses;
drop policy if exists "Membro pode atualizar despesa do grupo" on public.expenses;
drop policy if exists "Membro pode deletar (arquivar) despesa do grupo" on public.expenses;
drop policy if exists "Membro pode ver versões" on public.expense_versions;
drop policy if exists "Membro pode ver splits" on public.expense_splits;
drop policy if exists "Membro pode ver pagamentos do grupo" on public.payments;

-- =============================
-- 3. Recriar policies sem recursão
-- =============================

-- group_members
create policy "Usuário pode ver próprias associações"
  on public.group_members for select
  using (member_id = auth.uid());

create policy "Membro pode ver membros do grupo"
  on public.group_members for select
  using (user_is_group_member(group_id));

-- groups
create policy "Usuário pode criar grupo"
  on public.groups for insert
  with check (created_by = auth.uid());

create policy "Membro pode ver grupo"
  on public.groups for select
  using (user_is_group_member(id));

create policy "Criador pode atualizar grupo"
  on public.groups for update
  using (created_by = auth.uid());

-- invites
create policy "Membro pode ver convites do grupo"
  on public.invites for select
  using (user_is_group_member(group_id));

-- expenses
create policy "Membro pode ver despesas do grupo"
  on public.expenses for select
  using (user_is_group_member(group_id));

create policy "Membro pode criar despesa no grupo"
  on public.expenses for insert
  with check (user_is_group_member(group_id));

create policy "Membro pode atualizar despesa do grupo"
  on public.expenses for update
  using (user_is_group_member(group_id));

create policy "Membro pode deletar (arquivar) despesa do grupo"
  on public.expenses for delete
  using (user_is_group_member(group_id));

-- expense_versions
create policy "Membro pode ver versões"
  on public.expense_versions for select
  using (user_is_group_member(
    (select group_id from public.expenses where id = expense_id)
  ));

-- expense_splits
create policy "Membro pode ver splits"
  on public.expense_splits for select
  using (user_is_group_member(
    (select group_id from public.expenses where id = expense_id)
  ));

-- payments
create policy "Membro pode ver pagamentos do grupo"
  on public.payments for select
  using (user_is_group_member(
    (select group_id from public.expenses where id = expense_id)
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

-- =============================
-- 4. Verificar se profile existe
-- =============================
select * from public.profiles;
