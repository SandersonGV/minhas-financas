import { useStatement } from '../hooks/useStatement'
import { formatBRL, formatMonth, toMonthString, fromMonthString } from '../lib/format'

function pctChange(current: number, previous: number): { pct: string; dir: 'up' | 'down' | 'same' } {
  if (previous === 0) return { pct: '—', dir: 'same' }
  const diff = ((current - previous) / previous) * 100
  const pct = `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}%`
  return { pct, dir: diff > 0.5 ? 'up' : diff < -0.5 ? 'down' : 'same' }
}

export default function MonthComparison({ groupId, monthStr }: { groupId: string; monthStr: string }) {
  const { year, month } = fromMonthString(monthStr)
  const prevDate = new Date(year, month - 1, 1)
  const prevMonthStr = toMonthString(prevDate.getFullYear(), prevDate.getMonth())

  const { data: cur } = useStatement(groupId, monthStr)
  const { data: prev } = useStatement(groupId, prevMonthStr)

  const curTotal = Object.values(cur?.totalByMember ?? {}).reduce((s, v) => s + v, 0)
  const prevTotal = Object.values(prev?.totalByMember ?? {}).reduce((s, v) => s + v, 0)
  const totalChange = pctChange(curTotal, prevTotal)

  const curPaid = cur?.lines.filter((l) => l.shared).reduce(
    (s, l) => s + Object.entries(l.amountByMember).reduce((a, [mid, v]) => a + (l.payments[mid]?.is_paid ? v : 0), 0), 0
  ) ?? 0

  return (
    <div className="card space-y-3">
      <h3 className="text-sm font-medium text-muted">Comparativo mês a mês</h3>

      {/* Total do grupo */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <p className="text-xs text-muted">Total do grupo</p>
          <p className="text-xs text-muted/60">{formatMonth(prevDate.getFullYear(), prevDate.getMonth())}</p>
          <p className="font-medium">{prev ? formatBRL(prevTotal) : '...'}</p>
        </div>
        <div className="text-right space-y-0.5">
          <p className="text-xs" />
          <p className="text-xs text-muted/60">{formatMonth(year, month)}</p>
          <p className="font-medium text-lg">{cur ? formatBRL(curTotal) : '...'}</p>
        </div>
        <div className="text-right min-w-[60px]">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
            totalChange.dir === 'up' ? 'bg-danger/20 text-danger' :
            totalChange.dir === 'down' ? 'bg-emerald-500/20 text-emerald-400' :
            'bg-text-muted/10 text-muted'
          }`}>
            {totalChange.pct}
          </span>
        </div>
      </div>

      {/* Barra visual */}
      <div className="h-2 bg-bg-elevated rounded-full overflow-hidden">
        <div
          className="h-full bg-accent rounded-full transition-all"
          style={{ width: `${prevTotal > 0 ? Math.min(100, (curTotal / prevTotal) * 100) : 0}%` }}
        />
      </div>

      {/* Pago */}
      <div className="flex items-center justify-between text-xs text-muted pt-1 border-t border-text-muted/10">
        <span>Pago este mês</span>
        <span className="text-emerald-400 font-medium">{formatBRL(curPaid)}</span>
      </div>
    </div>
  )
}
