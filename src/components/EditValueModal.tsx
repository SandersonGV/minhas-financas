import { useState } from 'react'

type Props = {
  expenseName: string
  currentAmount: number
  onSave: (amount: number, validFrom: string) => void
  onClose: () => void
}

export default function EditValueModal({ expenseName, currentAmount, onSave, onClose }: Props) {
  const [amount, setAmount] = useState(String(currentAmount / 100))
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 7))
  const [error, setError] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cents = Math.round(parseFloat(amount.replace(',', '.')) * 100)
    if (cents <= 0) {
      setError('Valor deve ser maior que zero')
      return
    }
    onSave(cents, validFrom)
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="card w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-serif">Editar valor</h3>
        <p className="text-sm text-muted">{expenseName}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm mb-1">Novo valor (R$)</label>
            <input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="input" required />
          </div>
          <div>
            <label className="block text-sm mb-1">A partir de</label>
            <input type="month" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className="input" required />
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
