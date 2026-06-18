import { useMutation } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import * as XLSX from 'xlsx'
import type { Expense, Payment } from '../lib/types'

export type ExportLine = {
  month: string
  expenseId: string
  name: string
  type: string
  totalAmount: number
  installments: number | null
  installmentIndex: number | null
  amountByMember: Record<string, number>
  payments: Record<string, { isPaid: boolean; paidAt: string | null } | null>
}

export type ExportData = {
  lines: ExportLine[]
}

export type ExportOptions = {
  fromMonth: string
  toMonth: string
  includeIndividual: boolean
  includeArchived: boolean
  summary: boolean
  format: 'xlsx' | 'csv'
}

const TYPE_LABEL: Record<string, string> = {
  FIXED: 'Fixa',
  SUBSCRIPTION: 'Assinatura',
  INSTALLMENT: 'Parcelada',
  VARIABLE: 'Variável',
}

const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

function fmtNum(v: number): string {
  const str = (v / 100).toFixed(2)
  const [intPart, decPart] = str.split('.')
  const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `R$ ${intFormatted},${decPart}`
}

function fmtCsv(v: number): string {
  return (v / 100).toFixed(2).replace('.', ',')
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${y}`
}

function filterLines(lines: ExportLine[], memberMap: Record<string, string>, includeIndividual: boolean) {
  if (includeIndividual) return lines
  return lines.filter((l) => {
    const active = Object.keys(l.amountByMember).filter((mid) => l.amountByMember[mid] > 0)
    return active.length > 1
  })
}

function buildMonths(lines: ExportLine[]): Record<string, ExportLine[]> {
  const byMonth: Record<string, ExportLine[]> = {}
  for (const line of lines) {
    if (!byMonth[line.month]) byMonth[line.month] = []
    byMonth[line.month].push(line)
  }
  return byMonth
}

// --- Detailed XLSX ---
function sheetRows(lines: ExportLine[], memberMap: Record<string, string>) {
  const header = ['Despesa', 'Tipo', 'Parcela', 'Total (R$)', 'Responsável', 'Valor (R$)', 'Pago', 'Data Pagamento']
  const data = lines.flatMap((line) => {
    const base = [
      line.name,
      TYPE_LABEL[line.type] ?? line.type,
      line.installmentIndex != null ? `${line.installmentIndex}/${line.installments}` : '',
      line.installments ? fmtNum(line.totalAmount * line.installments) : fmtNum(line.totalAmount),
    ]
    const memberIds = Object.keys(line.amountByMember)
    if (memberIds.length === 0) return [[...base, '', '', '', '']]
    return memberIds.map((mid) => {
      const pm = line.payments[mid]
      return [
        ...base,
        memberMap[mid] ?? mid,
        fmtNum(line.amountByMember[mid]),
        pm?.isPaid ? 'Sim' : 'Não',
        pm?.paidAt ? new Date(pm.paidAt).toLocaleDateString('pt-BR') : '',
      ]
    })
  })

  const memberTotals: Record<string, number> = {}
  for (const line of lines)
    for (const [mid, val] of Object.entries(line.amountByMember))
      memberTotals[mid] = (memberTotals[mid] ?? 0) + val

  const grandTotal = Object.values(memberTotals).reduce((s, v) => s + v, 0)
  const totalRow = ['', '', '', '', 'TOTAL', fmtNum(grandTotal), '', '']
  const memberTotalRows = Object.entries(memberTotals)
    .filter(([_, v]) => v > 0)
    .map(([mid, v]) => ['', '', '', '', memberMap[mid] ?? mid, fmtNum(v), '', ''])

  return [header, ...data, ...memberTotalRows, totalRow]
}

// --- Summary XLSX ---
function summaryRows(lines: ExportLine[], memberMap: Record<string, string>) {
  const memberIds = [...new Set(lines.flatMap((l) => Object.keys(l.amountByMember)))]
  const memberHeaders = memberIds.map((mid) => memberMap[mid] ?? mid)
  const header = ['Mês', 'Total (R$)', ...memberHeaders, 'Pago (R$)']

  const byMonth = buildMonths(lines)
  const sorted = Object.keys(byMonth).sort()

  const grandMonthTotals: Record<string, number> = {}
  const grandMemberTotals: Record<string, number> = {}

  const data = sorted.map((month) => {
    const monthLines = byMonth[month]
    const monthTotal = monthLines.reduce((s, l) => s + Object.values(l.amountByMember).reduce((a, v) => a + v, 0), 0)
    const monthPaid = monthLines.reduce(
      (s, l) => s + Object.entries(l.amountByMember).reduce((a, [mid, v]) => a + (l.payments[mid]?.is_paid ? v : 0), 0),
      0,
    )
    const memberTotals: Record<string, number> = {}
    for (const l of monthLines)
      for (const [mid, v] of Object.entries(l.amountByMember))
        memberTotals[mid] = (memberTotals[mid] ?? 0) + v

    grandMonthTotals[month] = (grandMonthTotals[month] ?? 0) + monthTotal
    for (const [mid, v] of Object.entries(memberTotals))
      grandMemberTotals[mid] = (grandMemberTotals[mid] ?? 0) + v

    const row = [monthLabel(month), fmtNum(monthTotal)]
    for (const mid of memberIds) row.push(fmtNum(memberTotals[mid] ?? 0))
    row.push(fmtNum(monthPaid))
    return row
  })

  const totalRow = ['TOTAL', fmtNum(Object.values(grandMonthTotals).reduce((s, v) => s + v, 0))]
  for (const mid of memberIds) totalRow.push(fmtNum(grandMemberTotals[mid] ?? 0))
  totalRow.push('')

  return [header, ...data, totalRow]
}

function buildXlsx(lines: ExportLine[], memberMap: Record<string, string>, summary: boolean) {
  const wb = XLSX.utils.book_new()

  if (summary) {
    const rows = summaryRows(lines, memberMap)
    const ws = XLSX.utils.aoa_to_sheet(rows)
    ws['!cols'] = [{ wch: 16 }, { wch: 14 }, ...rows[0].slice(2).map(() => ({ wch: 16 }))]
    ws['!autofilter'] = { ref: `A1:${String.fromCharCode(64 + rows[0].length)}${rows.length}` }
    ws['!freeze'] = { xSplit: 0, ySplit: 1 }
    XLSX.utils.book_append_sheet(wb, ws, 'Resumo')
    return wb
  }

  const byMonth = buildMonths(lines)
  const sorted = Object.keys(byMonth).sort()

  for (const month of sorted) {
    const rows = sheetRows(byMonth[month], memberMap)
    const ws = XLSX.utils.aoa_to_sheet(rows)
    ws['!cols'] = [
      { wch: 22 }, { wch: 12 }, { wch: 8 }, { wch: 14 },
      { wch: 20 }, { wch: 14 }, { wch: 8 }, { wch: 14 },
    ]
    ws['!autofilter'] = { ref: `A1:H${rows.length}` }
    ws['!freeze'] = { xSplit: 0, ySplit: 1 }
    XLSX.utils.book_append_sheet(wb, ws, monthLabel(month))
  }
  return wb
}

// --- CSV ---
function buildCsv(lines: ExportLine[], memberMap: Record<string, string>, summary: boolean): string {
  if (summary) {
    const rows = summaryRows(lines, memberMap)
    return rows.map((r) => r.join(';')).join('\n')
  }

  const lines_by_month = buildMonths(lines)
  const sorted = Object.keys(lines_by_month).sort()
  const parts: string[] = []

  for (const month of sorted) {
    if (parts.length > 0) parts.push('')
    parts.push(`"${monthLabel(month)}"`)
    const rows = sheetRows(lines_by_month[month], memberMap)
    parts.push(rows.map((r) => r.join(';')).join('\n'))
  }
  return parts.join('\n')
}

export function exportToXlsx(
  data: ExportData,
  groupName: string,
  members: { id: string; name: string }[],
  opts: ExportOptions,
) {
  const memberMap = Object.fromEntries(members.map((m) => [m.id, m.name]))
  const filtered = filterLines(data.lines, memberMap, opts.includeIndividual)
  if (filtered.length === 0) { toast('Nenhuma despesa para exportar com esses filtros.', 'error'); return }
  const wb = buildXlsx(filtered, memberMap, opts.summary)
  XLSX.writeFile(wb, `MinhasFinancas_${groupName}.xlsx`)
}

export function exportToCsv(
  data: ExportData,
  groupName: string,
  members: { id: string; name: string }[],
  opts: ExportOptions,
) {
  const memberMap = Object.fromEntries(members.map((m) => [m.id, m.name]))
  const filtered = filterLines(data.lines, memberMap, opts.includeIndividual)
  if (filtered.length === 0) { toast('Nenhuma despesa para exportar com esses filtros.', 'error'); return }
  const csv = buildCsv(filtered, memberMap, opts.summary)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `MinhasFinancas_${groupName}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function monthToIndex(ym: string): number {
  const [y, m] = ym.split('-').map(Number)
  return y * 12 + m
}

function getMonthsInRange(fromMonth: string, toMonth: string): string[] {
  const result: string[] = []
  let cur = fromMonth
  while (cur <= toMonth) {
    result.push(cur)
    const [y, m] = cur.split('-').map(Number)
    const d = new Date(y, m, 1)
    cur = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }
  return result
}

export function useExportStatement() {
  return useMutation({
    mutationFn: async ({ groupId, ...opts }: { groupId: string } & ExportOptions) => {
      const query = supabase
        .from('expenses')
        .select('*, expense_versions(*), expense_splits(*)')
        .eq('group_id', groupId)

      if (!opts.includeArchived) query.is('archived_at', null)

      const { data: expenses, error: expErr } = await query
      if (expErr) throw expErr

      const { data: payments, error: payErr } = await supabase
        .from('payments')
        .select('*')
        .in('expense_id', (expenses as Expense[]).map((e) => e.id))
        .gte('reference_month', opts.fromMonth)
        .lte('reference_month', opts.toMonth)
      if (payErr) throw payErr

      const monthRange = getMonthsInRange(opts.fromMonth, opts.toMonth)
      const lines: ExportLine[] = []

      for (const month of monthRange) {
        const curIdx = monthToIndex(month)

        for (const exp of expenses as Expense[]) {
          const versions = exp.expense_versions ?? []
          if (versions.length === 0) continue
          const sorted = versions.sort((a, b) => a.valid_from.localeCompare(b.valid_from))
          const version = sorted.filter((v) => v.valid_from <= month).pop()
          if (!version) continue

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
          const paymentsByMember: Record<string, { isPaid: boolean; paidAt: string | null } | null> = {}

          for (const sp of splits) {
            const memAmount = Math.round(totalAmount * (sp.percentage / 100))
            amountByMember[sp.member_id] = memAmount

            const pay = (payments as Payment[]).find(
              (p) => p.expense_id === exp.id && p.member_id === sp.member_id && p.reference_month === month
            )
            if (pay) {
              paymentsByMember[sp.member_id] = { isPaid: pay.is_paid, paidAt: pay.paid_at }
            } else {
              paymentsByMember[sp.member_id] = null
            }
          }

          const installmentIndex = curIdx - startIdx + 1

          lines.push({
            month,
            expenseId: exp.id,
            name: exp.name,
            type: exp.expense_type,
            totalAmount,
            installments: exp.installments,
            installmentIndex: exp.expense_type === 'INSTALLMENT' ? installmentIndex : null,
            amountByMember,
            payments: paymentsByMember,
          })
        }
      }

      return { lines } as ExportData
    },
    onSuccess: () => toast('Arquivo exportado com sucesso!', 'success'),
    onError: (err) => toast(err instanceof Error ? err.message : 'Erro ao exportar', 'error'),
  })
}
