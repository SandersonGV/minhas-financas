import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { formatBRL, formatMonth, currentYearMonth, toMonthString, fromMonthString } from '../lib/format'
import { useMyGroup } from '../hooks/useGroup'
import { useStatement, useMarkAsPaid, useUnmarkPayment } from '../hooks/useStatement'
import { useUpdateExpenseValue, useUpdateExpenseSplit, useArchiveExpense } from '../hooks/useExpenses'
import { useExportStatement, exportToXlsx, exportToCsv } from '../hooks/useExportStatement'
import type { ExportOptions } from '../hooks/useExportStatement'
import { useAuthStore } from '../stores/authStore'
import EditValueModal from '../components/EditValueModal'
import EditSplitModal from '../components/EditSplitModal'
import ArchiveConfirmModal from '../components/ArchiveConfirmModal'
import ExportModal from '../components/ExportModal'
import { DashboardSkeleton } from '../components/Skeleton'
import MonthComparison from '../components/MonthComparison'

const TYPE_LABEL: Record<string, string> = {
  FIXED: 'Fixa',
  SUBSCRIPTION: 'Assinatura',
  INSTALLMENT: 'Parcelada',
  VARIABLE: 'Variável',
}

const FILTERS = [
  { value: 'ALL', label: 'Todas' },
  { value: 'FIXED', label: 'Fixa' },
  { value: 'SUBSCRIPTION', label: 'Assinatura' },
  { value: 'INSTALLMENT', label: 'Parcelada' },
  { value: 'VARIABLE', label: 'Variável' },
]

export default function DashboardPage() {
  const initial = useMemo(() => currentYearMonth(), [])
  const [monthStr, setMonthStr] = useState(toMonthString(initial.year, initial.month))
  const [filterType, setFilterType] = useState('ALL')
  const [menuExpenseId, setMenuExpenseId] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState<string | null>(null)
  const [editingSplit, setEditingSplit] = useState<string | null>(null)
  const [archivingExpense, setArchivingExpense] = useState<string | null>(null)
  const [showExportModal, setShowExportModal] = useState(false)
  const exportMut = useExportStatement()

  const user = useAuthStore((s) => s.user)
  const { data: group, isLoading: groupLoading } = useMyGroup()
  const { data: statement, isLoading } = useStatement(group?.id, monthStr)
  const markAsPaid = useMarkAsPaid()
  const unmarkPayment = useUnmarkPayment()
  const updateValue = useUpdateExpenseValue()
  const updateSplit = useUpdateExpenseSplit()
  const archiveExpense = useArchiveExpense()

  const { year, month } = fromMonthString(monthStr)
  const isFuture = monthStr > toMonthString(initial.year, initial.month)

  const myMemberId = group?.group_members?.find((m) => m.member_id === user?.id)?.id
  const myTotal = myMemberId ? (statement?.totalByMember[myMemberId] ?? 0) : 0
  const myPending = myMemberId ? (statement?.pendingByMember[myMemberId] ?? 0) : 0

  const visibleLines = useMemo(() => {
    if (!statement) return []
    return statement.lines.filter((l) => l.shared || (myMemberId && (l.amountByMember[myMemberId] ?? 0) > 0))
  }, [statement, myMemberId])

  const groupTotal = statement
    ? statement.lines.filter((l) => l.shared).reduce((s, l) => s + Object.values(l.amountByMember).reduce((a, v) => a + v, 0), 0)
    : 0
  const groupPaid = statement
    ? statement.lines.filter((l) => l.shared).reduce(
        (s, l) => s + Object.entries(l.amountByMember).reduce((a, [mid, v]) => a + (l.payments[mid]?.is_paid ? v : 0), 0),
        0
      )
    : 0

  const filteredLines = useMemo(() => {
    if (filterType === 'ALL') return visibleLines
    return visibleLines.filter((l) => l.type === filterType)
  }, [visibleLines, filterType])

  const onPrev = () => {
    const d = new Date(year, month - 1, 1)
    setMonthStr(toMonthString(d.getFullYear(), d.getMonth()))
  }
  const onNext = () => {
    const d = new Date(year, month + 1, 1)
    setMonthStr(toMonthString(d.getFullYear(), d.getMonth()))
  }

  const memberName = (memberId: string) => {
    const m = group?.group_members?.find((gm) => gm.id === memberId)
    return m?.profiles?.name ?? m?.member_id?.slice(0, 8) ?? memberId.slice(0, 8)
  }

  const lineById = (id: string) => filteredLines.find((l) => l.expenseId === id)
  const currentSplits = (id: string) => {
    const line = lineById(id)
    const totalAmount = line?.totalAmount ?? 0
    const allMembers = group?.group_members ?? []
    return allMembers.map((m) => {
      const mid = m.id
      const amount = line?.amountByMember[mid] ?? 0
      const pct = totalAmount > 0 ? Math.round((amount / totalAmount) * 1000) / 10 : 0
      return { memberId: mid, name: memberName(mid), percentage: pct }
    })
  }

  if (groupLoading) {
    return <DashboardSkeleton />
  }

  if (!group?.id) {
    return (
      <div className="card text-center py-12 space-y-4">
        <h2 className="text-2xl font-serif">Bem-vindo ao Minhas Finanças</h2>
        <p className="text-muted text-sm">Você ainda não tem um grupo. Crie um para começar a dividir despesas.</p>
        <Link to="/membros" className="btn-primary">Criar grupo</Link>
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-serif">{group?.name ?? 'Minhas Finanças'}</h2>
        <div className="flex items-center gap-2">
          {visibleLines.length > 0 && (
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="btn-secondary text-sm"
              disabled={exportMut.isPending}
            >
              {exportMut.isPending ? 'Exportando...' : 'Exportar'}
            </button>
          )}
          <Link to="/nova-despesa" className="btn-primary text-sm">+ Nova despesa</Link>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <button onClick={onPrev} className="btn-secondary text-sm">← Anterior</button>
        <h3 className="text-lg font-medium">{formatMonth(year, month)}</h3>
        <button onClick={onNext} className="btn-secondary text-sm">Próximo →</button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="card">
          <p className="text-sm text-muted mb-1">Total do grupo{isFuture ? ' (previsto)' : ''}</p>
          <p className="text-2xl font-medium">{isLoading ? '...' : formatBRL(groupTotal)}</p>
          <p className="text-xs text-emerald-400/70 mt-1">{formatBRL(groupPaid)} pago</p>
        </div>
        <div className="card">
          <p className="text-sm text-muted mb-1">Você paga{isFuture ? ' (previsto)' : ''}</p>
          <p className="text-2xl font-medium">{isLoading ? '...' : formatBRL(myTotal)}</p>
          {!isFuture && myPending > 0 ? (
            <p className="text-sm text-amber-400 mt-1">{formatBRL(myPending)} em aberto</p>
          ) : !isFuture && myTotal > 0 ? (
            <p className="text-sm text-emerald-400 mt-1">Tudo pago ✓</p>
          ) : null}
        </div>
      </div>

      {group?.id && <MonthComparison groupId={group.id} monthStr={monthStr} />}

      <div className="flex gap-2 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilterType(f.value)}
            className={`text-xs px-3 py-1.5 rounded-full border transition ${
              filterType === f.value
                ? 'bg-accent text-white border-accent'
                : 'bg-bg-card text-muted border-text-muted/20 hover:border-accent/50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filteredLines.length === 0 ? (
        <div className="card text-center py-8 text-muted">
          <p>Nenhuma despesa neste mês.</p>
          <Link to="/nova-despesa" className="btn-primary text-sm mt-3 inline-block">+ Adicionar despesa</Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLines.map((line) => {
            const isPaid = myMemberId ? line.payments[myMemberId]?.is_paid ?? false : false
            const myAmount = myMemberId ? line.amountByMember[myMemberId] ?? 0 : 0

            return (
              <div key={line.expenseId} className="card flex items-center justify-between relative">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{line.name}</p>
                    {line.installmentIndex && (
                      <span className="text-xs text-muted shrink-0">{line.installmentIndex}/{line.installments}</span>
                    )}
                    {isFuture && <span className="text-xs text-amber-400/70 shrink-0">(previsto)</span>}
                  </div>
                  <p className="text-xs text-muted mt-0.5">{TYPE_LABEL[line.type] ?? line.type}</p>
                  <div className="flex gap-2 text-xs text-muted mt-0.5 flex-wrap">
                    {Object.entries(line.amountByMember).map(([mid, val]) => {
                      const pm = line.payments[mid]
                      const paid = pm?.is_paid ?? false
                      return (
                        <span key={mid} className={paid ? 'text-emerald-400/70' : ''}>
                          {paid ? '✓' : '○'} {memberName(mid)}: {formatBRL(val)}
                        </span>
                      )
                    })}
                  </div>
                  {line.installments && (
                    <p className="text-xs text-muted/60 mt-1">{formatBRL(line.totalAmount)}/mês · Total: {formatBRL(line.totalAmount * line.installments)} em {line.installments}x</p>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right shrink-0">
                    <p className={`font-medium tabular-nums ${isPaid ? 'text-emerald-400 line-through' : ''}`}>
                      {formatBRL(myAmount)}
                    </p>
                    {line.shared && (
                      <p className="text-xs text-muted">{formatBRL(myAmount)} de {formatBRL(Object.values(line.amountByMember).reduce((s, v) => s + v, 0))}</p>
                    )}
                  </div>
                  {myMemberId && myAmount > 0 && (isFuture ? (
                    <span className="text-xs text-muted/50 px-2 py-1">Previsto</span>
                  ) : (
                    <button
                      onClick={() => {
                        if (isPaid) {
                          unmarkPayment.mutate({ expenseId: line.expenseId, memberId: myMemberId, month: monthStr })
                        } else {
                          markAsPaid.mutate({ expenseId: line.expenseId, memberId: myMemberId, month: monthStr, amount: myAmount })
                        }
                      }}
                      className={`text-xs px-2 py-1 rounded ${isPaid ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'}`}
                    >
                      {isPaid ? 'Desmarcar' : 'Pagar'}
                    </button>
                  ))}
                  <div className="relative">
                    <button
                      onClick={() => setMenuExpenseId(menuExpenseId === line.expenseId ? null : line.expenseId)}
                      className="text-muted hover:text-text hover:bg-bg-elevated rounded p-1.5 text-lg leading-none"
                      title="Opções"
                    >⋮</button>
                    {menuExpenseId === line.expenseId && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenuExpenseId(null)} />
                        <div className="absolute right-0 top-8 z-20 bg-bg-elevated border border-text-muted/10 rounded-xl shadow-xl py-1 min-w-[160px]">
                          <button
                            onClick={() => { setMenuExpenseId(null); setEditingValue(line.expenseId) }}
                            className="block w-full text-left px-4 py-2 text-sm hover:bg-bg-card"
                          >Editar valor</button>
                          <button
                            onClick={() => { setMenuExpenseId(null); setEditingSplit(line.expenseId) }}
                            className="block w-full text-left px-4 py-2 text-sm hover:bg-bg-card"
                          >Editar divisão</button>
                          <hr className="border-text-muted/10 my-1" />
                          <button
                            onClick={() => { setMenuExpenseId(null); setArchivingExpense(line.expenseId) }}
                            className="block w-full text-left px-4 py-2 text-sm text-danger hover:bg-bg-card"
                          >Arquivar</button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editingValue && lineById(editingValue) && (
        <EditValueModal
          expenseName={lineById(editingValue)!.name}
          currentAmount={lineById(editingValue)!.totalAmount}
          onSave={(amount, validFrom) => {
            updateValue.mutate({ expenseId: editingValue, validFrom, amount })
            setEditingValue(null)
          }}
          onClose={() => setEditingValue(null)}
        />
      )}

      {editingSplit && lineById(editingSplit) && (
        <EditSplitModal
          expenseName={lineById(editingSplit)!.name}
          splits={currentSplits(editingSplit)}
          onSave={(splits) => {
            updateSplit.mutate({ expenseId: editingSplit, splits })
            setEditingSplit(null)
          }}
          onClose={() => setEditingSplit(null)}
        />
      )}

      {archivingExpense && lineById(archivingExpense) && (
        <ArchiveConfirmModal
          expenseName={lineById(archivingExpense)!.name}
          onConfirm={() => {
            archiveExpense.mutate(archivingExpense)
            setArchivingExpense(null)
          }}
          onClose={() => setArchivingExpense(null)}
        />
      )}

      {showExportModal && group && (
        <ExportModal
          isPending={exportMut.isPending}
          onClose={() => setShowExportModal(false)}
          onExport={(opts: ExportOptions) => {
            setShowExportModal(false)
            exportMut.mutate(
              { groupId: group.id, ...opts },
              {
                onSuccess: (data) => {
                  const members = (group.group_members ?? []).map((m) => ({
                    id: m.id,
                    name: m.profiles?.name ?? m.member_id.slice(0, 8),
                  }))
                  if (opts.format === 'csv') {
                    exportToCsv(data, group.name, members, opts)
                  } else {
                    exportToXlsx(data, group.name, members, opts)
                  }
                },
              },
            )
          }}
        />
      )}
    </>
  )
}
