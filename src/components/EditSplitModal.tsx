import { useState } from 'react'

type MemberSplit = {
  memberId: string
  name: string
  percentage: number
}

type Props = {
  expenseName: string
  splits: MemberSplit[]
  onSave: (splits: { memberId: string; percentage: number }[]) => void
  onClose: () => void
}

export default function EditSplitModal({ expenseName, splits: initial, onSave, onClose }: Props) {
  const [splits, setSplits] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {}
    for (const s of initial) init[s.memberId] = String(s.percentage)
    return init
  })
  const [error, setError] = useState('')

  const total = Object.values(splits).reduce((s, v) => s + parseFloat(v || '0'), 0)

  const distributeEqually = () => {
    const equal = (100 / initial.length).toFixed(1)
    const next: Record<string, string> = {}
    for (const s of initial) next[s.memberId] = equal
    setSplits(next)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (Math.abs(total - 100) > 0.1) {
      setError('Os percentuais devem somar 100%')
      return
    }
    onSave(initial.map((s) => ({ memberId: s.memberId, percentage: parseFloat(splits[s.memberId] || '0') })))
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="card w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-serif">Editar divisão</h3>
        <p className="text-sm text-muted">{expenseName}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            {initial.map((s) => (
              <div key={s.memberId} className="flex items-center gap-3">
                <span className="text-sm flex-1">{s.name}</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={splits[s.memberId] ?? ''}
                  onChange={(e) => setSplits((prev) => ({ ...prev, [s.memberId]: e.target.value }))}
                  className="input w-20 text-right"
                />
                <span className="text-xs text-muted w-4">%</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-sm">
            <button type="button" onClick={distributeEqually} className="text-accent hover:underline">Distribuir igualmente</button>
            <span className={Math.abs(total - 100) <= 0.1 ? 'text-emerald-400' : 'text-amber-400'}>
              Total: {total.toFixed(1)}%
            </span>
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}

          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
            <button type="submit" className="btn-primary flex-1">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  )
}
