import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { toast } from '../lib/toast'
import type { Expense, ExpenseType } from '../lib/types'

function expensesKey(groupId: string | undefined, month: string) {
  return ['expenses', groupId, month]
}

export type CreateExpenseInput = {
  groupId: string
  name: string
  expense_type: ExpenseType
  amount: number
  startMonth: string
  splits: { memberId: string; percentage: number }[]
  installments?: number
}

export function useExpenses(groupId: string | undefined, month: string) {
  return useQuery({
    queryKey: expensesKey(groupId, month),
    queryFn: async () => {
      if (!groupId) return []

      const { data: expenses, error } = await supabase
        .from('expenses')
        .select('*, expense_versions(*), expense_splits(*)')
        .eq('group_id', groupId)
        .is('archived_at', null)
      if (error) throw error

      const activeExpenses: Expense[] = []
      for (const exp of expenses as Expense[]) {
        if (exp.archived_at) continue

        const versions = exp.expense_versions ?? []
        if (versions.length === 0) continue

        const sorted = versions.sort((a, b) => a.valid_from.localeCompare(b.valid_from))
        const version = sorted.filter((v) => v.valid_from <= month).pop()
        if (!version) continue

        if (exp.expense_type === 'INSTALLMENT' && exp.installments) {
          const startIdx = monthToIndex(exp.start_month)
          const curIdx = monthToIndex(month)
          if (curIdx < startIdx) continue
          if (curIdx >= startIdx + exp.installments) continue
        }

        if (exp.expense_type !== 'INSTALLMENT') {
          if (month < exp.start_month) continue
        }

        activeExpenses.push({ ...exp, expense_versions: [version] })
      }

      return activeExpenses
    },
    enabled: !!groupId,
  })
}

function monthToIndex(ym: string): number {
  const [y, m] = ym.split('-').map(Number)
  return y * 12 + m
}

export function useCreateExpense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateExpenseInput) => {
      const uid = useAuthStore.getState().user?.id
      if (!uid) throw new Error('Usuário não autenticado')
      const { data: expense, error: expErr } = await supabase
        .from('expenses')
        .insert({
          group_id: input.groupId,
          name: input.name,
          expense_type: input.expense_type,
          start_month: input.startMonth,
          created_by: uid,
          installments: input.expense_type === 'INSTALLMENT' ? input.installments : null,
        })
        .select()
        .single()
      if (expErr) throw expErr

      const { error: verErr } = await supabase
        .from('expense_versions')
        .insert({
          expense_id: expense.id,
          valid_from: input.startMonth,
          amount: input.amount,
        })
      if (verErr) throw verErr

      const splits = input.splits.map((s) => ({
        expense_id: expense.id,
        member_id: s.memberId,
        percentage: s.percentage,
      }))
      const { error: splErr } = await supabase
        .from('expense_splits')
        .insert(splits)
      if (splErr) throw splErr

      return expense
    },
    onSuccess: (_data, vars) => {
      toast('Despesa criada com sucesso!', 'success')
      qc.invalidateQueries({ queryKey: ['expenses'] })
      qc.invalidateQueries({ queryKey: ['statement'] })
      qc.invalidateQueries({ queryKey: ['my-group'] })
    },
    onError: (err) => toast(err instanceof Error ? err.message : 'Erro ao criar despesa', 'error'),
  })
}

export function useUpdateExpenseValue() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ expenseId, validFrom, amount }: { expenseId: string; validFrom: string; amount: number }) => {
      const { error } = await supabase
        .from('expense_versions')
        .insert({ expense_id: expenseId, valid_from: validFrom, amount })
      if (error) throw error
    },
    onSuccess: () => {
      toast('Valor atualizado!', 'success')
      qc.invalidateQueries({ queryKey: ['expenses'] })
    },
    onError: () => toast('Erro ao atualizar valor', 'error'),
  })
}

export function useUpdateExpenseSplit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ expenseId, splits }: { expenseId: string; splits: { memberId: string; percentage: number }[] }) => {
      const { error: delErr } = await supabase
        .from('expense_splits')
        .delete()
        .eq('expense_id', expenseId)
      if (delErr) throw delErr

      const rows = splits.map((s) => ({
        expense_id: expenseId,
        member_id: s.memberId,
        percentage: s.percentage,
      }))
      const { error: insErr } = await supabase
        .from('expense_splits')
        .insert(rows)
      if (insErr) throw insErr
    },
    onSuccess: () => {
      toast('Divisão atualizada!', 'success')
      qc.invalidateQueries({ queryKey: ['expenses'] })
    },
    onError: () => toast('Erro ao atualizar divisão', 'error'),
  })
}

export function useArchiveExpense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (expenseId: string) => {
      const { error } = await supabase
        .from('expenses')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', expenseId)
      if (error) throw error
    },
    onSuccess: () => {
      toast('Despesa arquivada.', 'success')
      qc.invalidateQueries({ queryKey: ['expenses'] })
    },
    onError: () => toast('Erro ao arquivar', 'error'),
  })
}
