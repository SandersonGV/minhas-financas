import { useState } from 'react'
import { useInvestmentHoldings, useAddHolding, useDeleteHolding, useInvestmentFiis } from '../../hooks/useInvestments'
import type { InvestmentHolding } from '../../lib/types'
import { HoldingsSkeleton } from '../Skeleton'

export default function HoldingsSection() {
  const { data: holdings, isLoading } = useInvestmentHoldings()
  const { data: fiis } = useInvestmentFiis()
  const add = useAddHolding()
  const del = useDeleteHolding()

  const [showForm, setShowForm] = useState(false)
  const [ticker, setTicker] = useState('')
  const [shares, setShares] = useState('')
  const [price, setPrice] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))

  const openNew = () => {
    setTicker('')
    setShares('')
    setPrice('')
    setDate(new Date().toISOString().slice(0, 10))
    setShowForm(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    add.mutate({
      ticker, shares: parseFloat(shares), price: parseFloat(price), purchased_at: date,
    }, { onSuccess: () => setShowForm(false) })
  }

  const fiisMap = new Map(fiis?.map((f) => [f.ticker, f.price]) ?? [])

  if (isLoading) return <HoldingsSkeleton />

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-serif">Compras realizadas</h3>
        <button onClick={openNew} className="btn-primary text-sm">+ Nova compra</button>
      </div>

      {(!holdings || holdings.length === 0) && (
        <p className="text-sm text-muted">Nenhuma compra registrada.</p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted border-b border-bg-elevated">
              <th className="text-left py-2 pr-2">Ticker</th>
              <th className="text-right py-2 pr-2">Cotas</th>
              <th className="text-right py-2 pr-2">Preço</th>
              <th className="text-right py-2 pr-2">Total</th>
              <th className="text-right py-2 pr-2">Data</th>
              <th className="text-right py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {holdings?.map((h) => {
              const currentPrice = fiisMap.get(h.ticker)
              const total = h.shares * (currentPrice ?? h.price)
              return (
                <tr key={h.id} className="border-b border-bg-elevated last:border-0">
                  <td className="py-2 pr-2 font-medium">{h.ticker}</td>
                  <td className="py-2 pr-2 text-right">{h.shares.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="py-2 pr-2 text-right">R$ {h.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td className="py-2 pr-2 text-right">R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td className="py-2 pr-2 text-right text-muted">{new Date(h.purchased_at).toLocaleDateString('pt-BR')}</td>
                  <td className="py-2 text-right">
                    <button onClick={() => { if (confirm('Remover esta compra?')) del.mutate(h.id) }} className="text-xs text-danger/70 hover:text-danger">Remover</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowForm(false)}>
          <div className="card w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-serif">Nova compra</h3>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-sm mb-1">Ticker</label>
                <input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} className="input" placeholder="HGLG11" required />
              </div>
              <div>
                <label className="block text-sm mb-1">Quantidade de cotas</label>
                <input type="number" step="0.01" value={shares} onChange={(e) => setShares(e.target.value)} className="input" required />
              </div>
              <div>
                <label className="block text-sm mb-1">Preço unitário (R$)</label>
                <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="input" required />
              </div>
              <div>
                <label className="block text-sm mb-1">Data da compra</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" required />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary flex-1">Cancelar</button>
                <button type="submit" className="btn-primary flex-1" disabled={add.isPending}>
                  {add.isPending ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
