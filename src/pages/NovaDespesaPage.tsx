import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMyGroup } from '../hooks/useGroup'
import { useCreateExpense } from '../hooks/useExpenses'
import { useAuthStore } from '../stores/authStore'
import { formatBRL } from '../lib/format'
import type { ExpenseType } from '../lib/types'

export default function NovaDespesaPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { data: group } = useMyGroup()
  const create = useCreateExpense()

  const [name, setName] = useState('')
  const [type, setType] = useState<ExpenseType>('FIXED')
  const [amount, setAmount] = useState('')
  const [startMonth, setStartMonth] = useState(new Date().toISOString().slice(0, 7))
  const [installments, setInstallments] = useState('')
  const [splits, setSplits] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  const members = group?.group_members ?? []

  useMemo(() => {
    if (members.length > 0 && Object.keys(splits).length === 0) {
      const myMember = members.find((m) => m.member_id === user?.id)
      const init: Record<string, string> = {}
      for (const m of members) init[m.id] = m.id === myMember?.id ? '100' : '0'
      setSplits(init)
    }
  }, [members.length])

  const cents = parseFloat(amount.replace(',', '.')) * 100
  const valid = name.trim() && cents > 0
  const totalPct = Object.values(splits).reduce((s, v) => s + parseFloat(v || '0'), 0)

  const distributeEqually = () => {
    if (members.length === 0) return
    const equal = (100 / members.length).toFixed(1)
    const next: Record<string, string> = {}
    for (const m of members) next[m.id] = equal
    setSplits(next)
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid || !group) return
    setError('')

    const splitArray = Object.entries(splits)
      .map(([memberId, pct]) => ({ memberId, percentage: parseFloat(pct) }))
      .filter((sp) => sp.percentage > 0)
    const totalPct = splitArray.reduce((s, sp) => s + sp.percentage, 0)
    if (Math.abs(totalPct - 100) > 0.1) {
      setError('Os percentuais devem somar 100%')
      return
    }
    if (type === 'INSTALLMENT' && (parseInt(installments) < 2 || parseInt(installments) > 999)) {
      setError('Parcelamento deve ser entre 2 e 999 parcelas')
      return
    }

    create.mutate(
      {
        groupId: group.id,
        name: name.trim(),
        expense_type: type,
        amount: Math.round(cents),
        startMonth,
        splits: splitArray,
        installments: type === 'INSTALLMENT' ? parseInt(installments) : undefined,
      },
      {
        onSuccess: () => navigate('/'),
        onError: (err) => setError(err instanceof Error ? err.message : 'Erro ao criar despesa'),
      },
    )
  }

  if (!group) {
    return (
      <div className="card text-center py-12 text-muted">
        <p>Crie um grupo primeiro para adicionar despesas.</p>
      </div>
    )
  }

  return (
    <>
      <button onClick={() => navigate('/')} className="text-sm text-muted hover:text-text mb-4 inline-block">← Voltar</button>
      <h2 className="text-2xl font-serif mb-6">Nova despesa</h2>

      <form onSubmit={onSubmit} className="space-y-5 max-w-lg">
        <div>
          <label className="block text-sm mb-1">Nome</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Ex: Aluguel" required />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">Tipo</label>
            <select value={type} onChange={(e) => setType(e.target.value as ExpenseType)} className="input">
              <option value="FIXED">Fixa</option>
              <option value="SUBSCRIPTION">Assinatura</option>
              <option value="INSTALLMENT">Parcelada</option>
              <option value="VARIABLE">Variável</option>
            </select>
          </div>
          <div>
            <label className="block text-sm mb-1">Valor (R$)</label>
            <input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="input" placeholder="150,00" required />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">Mês início</label>
            <input type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} className="input" required />
          </div>
          {type === 'INSTALLMENT' && (
            <div>
              <label className="block text-sm mb-1">Parcelas</label>
              <input type="number" min="2" max="999" value={installments} onChange={(e) => setInstallments(e.target.value)} className="input" placeholder="12" required />
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm mb-2">Rateio entre os membros</label>
          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-2">
                <span className="text-sm flex-1">{m.profiles?.name ?? m.member_id.slice(0, 8)}</span>
                {cents > 0 && <span className="text-xs text-muted tabular-nums shrink-0">{formatBRL(Math.round(cents * (parseFloat(splits[m.id] || '0') / 100)))}</span>}
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={splits[m.id] ?? ''}
                  onChange={(e) => setSplits((prev) => ({ ...prev, [m.id]: e.target.value }))}
                  className="input w-16 text-right"
                />
                <span className="text-xs text-muted shrink-0">%</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-sm">
            <button type="button" onClick={distributeEqually} className="text-accent hover:underline">Distribuir igualmente</button>
            <span className={Math.abs(totalPct - 100) <= 0.1 ? 'text-emerald-400' : 'text-amber-400'}>
              Total: {totalPct.toFixed(1)}%
            </span>
          </div>
        </div>

        {error && <div className="bg-danger/10 border border-danger/30 rounded-lg p-3 text-sm text-danger">{error}</div>}

        <button type="submit" className="btn-primary w-full" disabled={!valid || create.isPending}>
          {create.isPending ? 'Criando...' : 'Criar despesa'}
        </button>
      </form>
    </>
  )
}
