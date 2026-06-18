import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useMyGroup } from './useGroup'
import { toast } from '../lib/toast'
import type { Expense, Payment, Statement, StatementLine } from '../lib/types'

function statementKey(groupId: string | undefined, month: string) {
  return ['statement', groupId, month]
}

export function useStatement(groupId: string | undefined, month: string) {
  const { data: group } = useMyGroup()

  return useQuery({
    queryKey: statementKey(groupId, month),
    queryFn: async () => {
      if (!groupId) throw new Error('no group')

      const { data: expenses, error: expErr } = await supabase
        .from('expenses')
        .select('*, expense_versions(*), expense_splits(*)')
        .eq('group_id', groupId)
        .is('archived_at', null)
      if (expErr) throw expErr

      const { data: payments, error: payErr } = await supabase
        .from('payments')
        .select('*')
        .eq('reference_month', month)
        .in('expense_id', (expenses as Expense[]).map((e) => e.id))
      if (payErr) throw payErr

      const lines: StatementLine[] = []
      const totalByMember: Record<string, number> = {}
      const pendingByMember: Record<string, number> = {}

      for (const exp of expenses as Expense[]) {
        const versions = exp.expense_versions ?? []
        if (versions.length === 0) continue
        const sorted = versions.sort((a, b) => a.valid_from.localeCompare(b.valid_from))
        const version = sorted.filter((v) => v.valid_from <= month).pop()
        if (!version) continue

        const curIdx = monthToIndex(month)
        const startIdx = monthToIndex(exp.start_month)

        if (curIdx < startIdx) continue
        if (exp.expense_type === 'VARIABLE' && curIdx > startIdx) continue
        if (exp.expense_type === 'INSTALLMENT' && exp.installments && curIdx >= startIdx + exp.installments) continue

        const splits = exp.expense_splits ?? []
        if (splits.length === 0) continue
        const totalPct = splits.reduce((s, sp) => s + sp.percentage, 0)
        if (totalPct === 0) continue

        const totalAmount = exp.expense_type === 'INSTALLMENT' && exp.installments
          ? Math.round(version.amount / exp.installments)
          : version.amount
        const amountByMember: Record<string, number> = {}
        const paymentsByMember: Record<string, { is_paid: boolean; paid_at: string | null } | null> = {}

        for (const sp of splits) {
          const memAmount = Math.round(totalAmount * (sp.percentage / 100))
          amountByMember[sp.member_id] = memAmount
          totalByMember[sp.member_id] = (totalByMember[sp.member_id] ?? 0) + memAmount

          const pay = (payments as Payment[]).find(
            (p) => p.expense_id === exp.id && p.member_id === sp.member_id
          )
          if (pay) {
            paymentsByMember[sp.member_id] = { is_paid: pay.is_paid, paid_at: pay.paid_at }
            if (!pay.is_paid) {
              pendingByMember[sp.member_id] = (pendingByMember[sp.member_id] ?? 0) + memAmount
            }
          } else {
            paymentsByMember[sp.member_id] = null
            pendingByMember[sp.member_id] = (pendingByMember[sp.member_id] ?? 0) + memAmount
          }
        }

        const installmentIndex = curIdx - startIdx + 1

        const activeMembers = Object.keys(amountByMember).filter((mid) => amountByMember[mid] > 0)
        const shared = activeMembers.length > 1

        lines.push({
          expenseId: exp.id,
          name: exp.name,
          type: exp.expense_type,
          totalAmount,
          installments: exp.installments,
          installmentIndex: exp.expense_type === 'INSTALLMENT' ? installmentIndex : null,
          amountByMember,
          payments: paymentsByMember,
          shared,
        })
      }

      return { month, lines, totalByMember, pendingByMember } as Statement
    },
    enabled: !!groupId,
  })
}

function monthToIndex(ym: string): number {
  const [y, m] = ym.split('-').map(Number)
  return y * 12 + m
}

export function useMarkAsPaid() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ expenseId, memberId, month, amount }: { expenseId: string; memberId: string; month: string; amount: number }) => {
      const { data: existing } = await supabase
        .from('payments')
        .select('*')
        .eq('expense_id', expenseId)
        .eq('member_id', memberId)
        .eq('reference_month', month)
        .single()

      if (existing) {
        const { error } = await supabase
          .from('payments')
          .update({ is_paid: true, paid_at: new Date().toISOString() })
          .eq('id', existing.id)
        if (error) throw error
      } else {
        const { error } = await supabase
          .from('payments')
          .insert({
            expense_id: expenseId,
            member_id: memberId,
            reference_month: month,
            amount,
            is_paid: true,
            paid_at: new Date().toISOString(),
          })
        if (error) throw error
      }
    },
    onSuccess: () => {
      toast('Pagamento registrado!', 'success')
      qc.invalidateQueries({ queryKey: ['statement'] })
    },
    onError: () => toast('Erro ao registrar pagamento', 'error'),
  })
}

export function useUnmarkPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ expenseId, memberId, month }: { expenseId: string; memberId: string; month: string }) => {
      const { error } = await supabase
        .from('payments')
        .update({ is_paid: false, paid_at: null })
        .eq('expense_id', expenseId)
        .eq('member_id', memberId)
        .eq('reference_month', month)
      if (error) throw error
    },
    onSuccess: () => {
      toast('Pagamento desmarcado.', 'info')
      qc.invalidateQueries({ queryKey: ['statement'] })
    },
    onError: () => toast('Erro ao desmarcar pagamento', 'error'),
  })
}
