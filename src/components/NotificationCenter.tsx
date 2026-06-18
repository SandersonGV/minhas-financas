import { useState } from 'react'
import { useMyGroup } from '../hooks/useGroup'
import { useStatement } from '../hooks/useStatement'
import { formatBRL, currentYearMonth, toMonthString } from '../lib/format'

function useNotifications() {
  const { data: group } = useMyGroup()
  const { year, month } = currentYearMonth()
  const monthStr = toMonthString(year, month)
  const { data: statement } = useStatement(group?.id, monthStr)

  if (!statement || !group?.group_members) return { totalPending: 0, unpaidCount: 0, items: [] }

  const memberMap = Object.fromEntries(
    group.group_members.map((m) => [m.id, m.profiles?.name ?? m.member_id.slice(0, 8)])
  )

  const items: { id: string; type: 'pending' | 'info'; message: string }[] = []
  const pendingByMember: Record<string, number> = {}

  for (const line of statement.lines) {
    for (const [mid, val] of Object.entries(line.amountByMember)) {
      const pm = line.payments[mid]
      if (!pm?.is_paid && val > 0) {
        pendingByMember[mid] = (pendingByMember[mid] ?? 0) + val
      }
    }
  }

  for (const [mid, val] of Object.entries(pendingByMember)) {
    const name = memberMap[mid] ?? mid.slice(0, 8)
    items.push({ id: `pending-${mid}`, type: 'pending', message: `${name}: ${formatBRL(val)} pendente` })
  }

  return {
    totalPending: Object.values(pendingByMember).reduce((s, v) => s + v, 0),
    unpaidCount: items.length,
    items,
  }
}

export default function NotificationCenter() {
  const [open, setOpen] = useState(false)
  const { totalPending, unpaidCount, items } = useNotifications()

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-xl text-muted hover:bg-bg-elevated hover:text-text transition"
        title="Notificações"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unpaidCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-danger text-white text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center rounded-full px-1">
            {unpaidCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed lg:absolute left-0 lg:left-auto top-12 z-50 bg-bg-elevated border border-text-muted/10 rounded-2xl shadow-xl w-80 max-h-[70vh] overflow-y-auto">
            <div className="p-4 border-b border-text-muted/10">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Notificações</h3>
                <span className="text-xs text-muted">{unpaidCount} pendência{unpaidCount !== 1 ? 's' : ''}</span>
              </div>
              {totalPending > 0 && (
                <p className="text-xs text-muted mt-1">
                  Total em aberto: <span className="text-amber-400 font-medium">{formatBRL(totalPending)}</span>
                </p>
              )}
            </div>

            {items.length === 0 ? (
              <div className="p-8 text-center text-muted text-sm">
                <p className="text-2xl mb-2">✓</p>
                <p>Nenhuma pendência</p>
                <p className="text-xs text-muted/60 mt-1">Todas as despesas estão pagas.</p>
              </div>
            ) : (
              <div className="p-2 space-y-1">
                {items.map((item) => (
                  <div key={item.id} className="flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-bg-card transition">
                    <span className={`mt-0.5 text-sm ${item.type === 'pending' ? 'text-amber-400' : 'text-accent'}`}>
                      {item.type === 'pending' ? '○' : 'ℹ'}
                    </span>
                    <p className="text-sm text-text">{item.message}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="p-3 border-t border-text-muted/10 text-center">
              <button onClick={() => setOpen(false)} className="text-xs text-accent hover:underline">
                Fechar
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
