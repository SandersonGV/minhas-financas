-- ============================================
-- POLICIES FALTANTES - Minhas Finanças
-- ============================================

-- Profiles
create policy "Usuário pode inserir próprio perfil"
  on public.profiles for insert
  with check (id = auth.uid());

-- Groups
-- (já temos INSERT, SELECT, UPDATE)

-- Group Members
create policy "Usuário pode inserir própria associação"
  on public.group_members for insert
  with check (member_id = auth.uid());

create policy "Owner pode remover membros"
  on public.group_members for delete
  using (
    exists (
      select 1 from public.group_members
      where group_id = group_members.group_id
      and member_id = auth.uid()
      and role = 'owner'
    )
  );

-- Invites
create policy "Membro pode criar convite"
  on public.invites for insert
  with check (user_is_group_member(group_id));

-- Expense Versions
create policy "Membro pode criar versão de despesa"
  on public.expense_versions for insert
  with check (user_is_group_member(
    (select group_id from public.expenses where id = expense_id)
  ));

-- Expense Splits
create policy "Membro pode criar split de despesa"
  on public.expense_splits for insert
  with check (user_is_group_member(
    (select group_id from public.expenses where id = expense_id)
  ));

create policy "Membro pode deletar split de despesa"
  on public.expense_splits for delete
  using (user_is_group_member(
    (select group_id from public.expenses where id = expense_id)
  ));

-- Payments
-- (já temos SELECT, INSERT, UPDATE)
