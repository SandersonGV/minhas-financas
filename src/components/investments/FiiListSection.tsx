import { useState } from 'react'
import { useInvestmentFiis, useUpsertFii, useDeleteFii, useUpdateFiiPrice, useInvestmentConfig, useNormalizeAllocations } from '../../hooks/useInvestments'
import type { InvestmentFii } from '../../lib/types'
import { FiiSkeleton } from '../Skeleton'

export default function FiiListSection() {
  const { data: fiis, isLoading } = useInvestmentFiis()
  const { data: config } = useInvestmentConfig()
  const upsert = useUpsertFii()
  const del = useDeleteFii()
  const updatePrice = useUpdateFiiPrice()
  const normalize = useNormalizeAllocations()

  const [showForm, setShowForm] = useState(false)
  const [ticker, setTicker] = useState('')
  const [name, setName] = useState('')
  const [allocation, setAllocation] = useState('')
  const [price, setPrice] = useState('')
  const [dividend, setDividend] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const openEdit = (fii: InvestmentFii) => {
    setTicker(fii.ticker)
    setName(fii.name ?? '')
    setAllocation(String(fii.allocation_pct))
    setPrice(fii.price ? String(fii.price) : '')
    setDividend(fii.dividend ? String(fii.dividend) : '')
    setEditingId(fii.id)
    setShowForm(true)
  }

  const openNew = () => {
    setTicker('')
    setName('')
    setAllocation('')
    setPrice('')
    setDividend('')
    setEditingId(null)
    setShowForm(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    const newAlloc = parseFloat(allocation) || 0

    if (editingId && fiis && fiis.length > 1) {
      const oldFii = fiis.find((f) => f.id === editingId)
      if (oldFii && oldFii.allocation_pct !== newAlloc) {
        const others = fiis.filter((f) => f.id !== editingId)
        const othersTotal = others.reduce((s, f) => s + f.allocation_pct, 0)
        if (othersTotal > 0) {
          const remaining = Math.max(0, 100 - newAlloc)
          const updates = others.map((f) => ({
            id: f.id,
            allocation_pct: Math.round((f.allocation_pct / othersTotal) * remaining * 100) / 100,
          }))
          normalize.mutate(updates)
        }
      }
    }

    upsert.mutate({
      ticker, name: name || undefined,
      allocation_pct: newAlloc,
      price: price ? parseFloat(price) : undefined,
      dividend: dividend ? parseFloat(dividend) : undefined,
    }, { onSuccess: () => setShowForm(false) })
  }

  const handleQuickPrice = (fii: InvestmentFii) => {
    const p = prompt(`Preço atual para ${fii.ticker}:`, String(fii.price ?? ''))
    if (p === null) return
    const num = parseFloat(p)
    if (isNaN(num) || num <= 0) return
    updatePrice.mutate({ id: fii.id, price: num, dividend: fii.dividend ?? 0 })
  }

  const monthlyContribution = config?.monthly_contribution ?? 2000
  const activeFiis = (fiis ?? []).filter((f) => f.price != null && f.price > 0 && f.allocation_pct > 0)
  const totalAlloc = activeFiis.reduce((s, f) => s + f.allocation_pct, 0)

  const cotasPorMes = (fii: InvestmentFii) => {
    if (!fii.price || fii.price <= 0 || totalAlloc === 0) return null
    return Math.floor((monthlyContribution * fii.allocation_pct / totalAlloc) / fii.price)
  }

  if (isLoading) return <FiiSkeleton />

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-serif">FIIs</h3>
        <button onClick={openNew} className="btn-primary text-sm">+ Novo FII</button>
      </div>

      {(!fiis || fiis.length === 0) && (
        <p className="text-sm text-muted">Nenhum FII cadastrado. Adicione os fundos que deseja projetar.</p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted border-b border-bg-elevated">
              <th className="text-left py-2 pr-2">Ticker</th>
              <th className="text-left py-2 pr-2">Nome</th>
              <th className="text-right py-2 pr-2">Aloc.</th>
              <th className="text-right py-2 pr-2">Cotas/mês</th>
              <th className="text-right py-2 pr-2">Preço</th>
              <th className="text-right py-2 pr-2">Divid.</th>
              <th className="text-right py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {fiis?.map((fii) => (
              <tr key={fii.id} className="border-b border-bg-elevated last:border-0">
                <td className="py-2 pr-2 font-medium">{fii.ticker}</td>
                <td className="py-2 pr-2 text-muted">{fii.name ?? '-'}</td>
                <td className="py-2 pr-2 text-right">{fii.allocation_pct}%</td>
                <td className="py-2 pr-2 text-right text-muted">
                  {cotasPorMes(fii) != null ? cotasPorMes(fii) : '-'}
                </td>
                <td className="py-2 pr-2 text-right">
                  {fii.price != null ? `R$ ${fii.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '-'}
                  <button onClick={() => handleQuickPrice(fii)} className="ml-1 text-xs text-accent hover:underline">editar</button>
                </td>
                <td className="py-2 pr-2 text-right">
                  {fii.dividend != null ? `R$ ${fii.dividend.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '-'}
                </td>
                <td className="py-2 text-right">
                  <button onClick={() => openEdit(fii)} className="text-xs text-accent hover:underline mr-2">Editar</button>
                  <button onClick={() => { if (confirm(`Remover ${fii.ticker}?`)) del.mutate(fii.id) }} className="text-xs text-danger/70 hover:text-danger">Remover</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowForm(false)}>
          <div className="card w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-serif">{editingId ? 'Editar FII' : 'Novo FII'}</h3>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-sm mb-1">Ticker</label>
                <input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} className="input" placeholder="HGLG11" required disabled={!!editingId} />
              </div>
              <div>
                <label className="block text-sm mb-1">Nome (opcional)</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="HGLG11" />
              </div>
              <div>
                <label className="block text-sm mb-1">Alocação (%)</label>
                <input type="number" step="0.01" value={allocation} onChange={(e) => setAllocation(e.target.value)} className="input" />
              </div>
              <div>
                <label className="block text-sm mb-1">Preço atual (R$)</label>
                <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="input" />
              </div>
              <div>
                <label className="block text-sm mb-1">Dividendo mensal (R$/cota)</label>
                <input type="number" step="0.01" value={dividend} onChange={(e) => setDividend(e.target.value)} className="input" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary flex-1">Cancelar</button>
                <button type="submit" className="btn-primary flex-1" disabled={upsert.isPending}>
                  {upsert.isPending ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
