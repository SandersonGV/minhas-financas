import { useState } from 'react'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts'
import { useInvestmentFiis, useInvestmentHoldings, useInvestmentConfig, useUpdateConfig, computeProjection } from '../../hooks/useInvestments'
import { ProjectionSkeleton } from '../Skeleton'
import YearDetailModal from './YearDetailModal'
import type { ProjectionYear } from '../../lib/types'

export default function ProjectionSection() {
  const { data: fiis, isLoading: fiisLoading } = useInvestmentFiis()
  const { data: holdings, isLoading: holdingsLoading } = useInvestmentHoldings()
  const { data: config, isLoading: configLoading } = useInvestmentConfig()
  const updateConfig = useUpdateConfig()

  const [years, setYears] = useState(10)
  const [reinvest, setReinvest] = useState(true)
  const [editingAporte, setEditingAporte] = useState(false)
  const [aporteValue, setAporteValue] = useState('')
  const [detailYear, setDetailYear] = useState<ProjectionYear | null>(null)
  const [dividendTarget, setDividendTarget] = useState('')

  if (fiisLoading || holdingsLoading || configLoading) return <ProjectionSkeleton />

  const projection = computeProjection(
    fiis ?? [], holdings ?? [], config?.monthly_contribution ?? 2000, years, reinvest,
  )

  const chartData = projection.map((y) => ({
    year: `Ano ${y.year}`,
    'Valor total': y.totalValue,
    'Dividendos acumulados': y.cumulativeDividends,
  }))

  const lastYear = projection[projection.length - 1]
  const avgContribution = lastYear ? lastYear.months.reduce((s, m) => s + m.contribution, 0) / 12 : 0
  const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const fmtSmall = (v: number) => v.toFixed(2)

  // --- Meta de dividendos ---
  const targetMonthly = parseFloat(dividendTarget.replace(',', '.')) || 0
  const activeFiis = (fiis ?? []).filter((f) => f.price != null && f.price > 0 && f.dividend != null)
  const totalAlloc = activeFiis.reduce((s, f) => s + f.allocation_pct, 0)
  const reachYear = targetMonthly > 0 ? projection.find((y) => y.monthlyDividends >= targetMonthly) : null

  const requiredSharesPerFii = targetMonthly > 0 && totalAlloc > 0
    ? activeFiis.map((f) => ({
        ticker: f.ticker,
        required: Math.ceil((targetMonthly * (f.allocation_pct / totalAlloc)) / (f.dividend ?? 1)),
        current: projection[0]?.byFii[f.ticker]?.shares ?? 0,
      }))
    : []

  const handleSaveAporte = () => {
    const v = parseFloat(aporteValue.replace(',', '.'))
    if (isNaN(v) || v < 0) return
    updateConfig.mutate(v)
    setEditingAporte(false)
  }

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-lg font-serif">Projeção</h3>
        <div className="flex items-center gap-3 text-sm">
          {editingAporte ? (
            <div className="flex gap-1 items-center">
              <span className="text-muted">Aporte/mês:</span>
              <input type="number" step="100" value={aporteValue} onChange={(e) => setAporteValue(e.target.value)} className="input w-24 text-sm" autoFocus />
              <button onClick={handleSaveAporte} className="btn-primary text-xs px-2 py-1">OK</button>
              <button onClick={() => setEditingAporte(false)} className="btn-secondary text-xs px-2 py-1">X</button>
            </div>
          ) : (
            <button onClick={() => { setAporteValue(String(config?.monthly_contribution ?? 2000)); setEditingAporte(true) }} className="text-accent hover:underline">
              Aporte: R$ {fmt(config?.monthly_contribution ?? 2000)}/mês
            </button>
          )}
          <label className="flex items-center gap-1 cursor-pointer">
            <input type="checkbox" checked={reinvest} onChange={(e) => setReinvest(e.target.checked)} className="accent-accent" />
            Reinvestir
          </label>
          <div className="flex gap-1">
            {[5, 10, 15, 20].map((y) => (
              <button key={y} onClick={() => setYears(y)} className={`px-2 py-0.5 rounded text-xs ${years === y ? 'bg-accent text-white' : 'bg-bg-elevated text-muted hover:text-text'}`}>
                {y}a
              </button>
            ))}
          </div>
        </div>
      </div>

      {projection.length > 0 && (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorDiv" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,139,158,0.1)" />
              <XAxis dataKey="year" stroke="#8b8b9e" fontSize={12} />
              <YAxis stroke="#8b8b9e" fontSize={12} tickFormatter={(v: number) => `R$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ background: '#1a1a22', border: '1px solid rgba(139,139,158,0.2)', borderRadius: '0.75rem', fontSize: '0.875rem' }}
                formatter={(value) => [`R$ ${(value ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, '']}
              />
              <Legend />
              <Area type="monotone" dataKey="Valor total" stroke="#6366f1" fill="url(#colorValue)" strokeWidth={2} />
              <Area type="monotone" dataKey="Dividendos acumulados" stroke="#22c55e" fill="url(#colorDiv)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted border-b border-bg-elevated">
              <th className="text-left py-2 pr-2">Ano</th>
              <th className="text-right py-2 pr-2">Cotas</th>
              <th className="text-right py-2 pr-2">Valor total</th>
              <th className="text-right py-2 pr-2">Dividendo/mês</th>
              <th className="text-right py-2 pr-2">Dividendos acum.</th>
              <th className="text-right py-2"></th>
            </tr>
          </thead>
          <tbody>
            {projection.map((y) => (
              <tr key={y.year} className="border-b border-bg-elevated last:border-0">
                <td className="py-2 pr-2 font-medium">Ano {y.year}</td>
                <td className="py-2 pr-2 text-right">{fmtSmall(y.totalShares)}</td>
                <td className="py-2 pr-2 text-right text-accent font-medium">R$ {fmt(y.totalValue)}</td>
                <td className="py-2 pr-2 text-right text-success">{y.monthlyDividends > 0 ? `R$ ${fmtSmall(y.monthlyDividends)}` : '-'}</td>
                <td className="py-2 text-right">R$ {fmt(y.cumulativeDividends)}</td>
                <td className="py-2 text-right">
                  <button onClick={() => setDetailYear(y)} className="text-xs text-accent hover:underline">Detalhar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {lastYear && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-bg-elevated rounded-xl p-3 text-center">
            <p className="text-xs text-muted">Aporte efetivo médio/mês</p>
            <p className="text-xl font-serif">R$ {fmt(avgContribution)}</p>
          </div>
          <div className="bg-bg-elevated rounded-xl p-3 text-center">
            <p className="text-xs text-muted">Patrimônio em {years} anos</p>
            <p className="text-xl font-serif text-accent">R$ {lastYear.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="bg-bg-elevated rounded-xl p-3 text-center">
            <p className="text-xs text-muted">Dividendo/mês ao final</p>
            <p className="text-xl font-serif text-success">R$ {fmtSmall(lastYear.monthlyDividends)}</p>
          </div>
          <div className="bg-bg-elevated rounded-xl p-3 text-center">
            <p className="text-xs text-muted">Dividendos totais no período</p>
            <p className="text-xl font-serif text-success">R$ {fmt(lastYear.cumulativeDividends)}</p>
          </div>
        </div>
      )}

      <details className="group">
        <summary className="text-sm font-medium cursor-pointer text-muted hover:text-text transition">
          Meta de dividendos ▾
        </summary>
        <div className="mt-3 space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted">Quero receber</span>
            <input
              type="number" step="100" min="0"
              value={dividendTarget}
              onChange={(e) => setDividendTarget(e.target.value)}
              className="input w-28 text-sm"
              placeholder="R$ 0"
            />
            <span className="text-sm text-muted">por mês</span>
          </div>
          {targetMonthly > 0 && (
            <div className="space-y-2 text-sm">
              {reachYear ? (
                <p className="text-success">✓ Atingido no <strong>Ano {reachYear.year}</strong></p>
              ) : (
                <p className="text-muted">Não atingido em {years} anos</p>
              )}
              {requiredSharesPerFii.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-muted border-b border-bg-elevated">
                        <th className="text-left py-1 pr-2">FII</th>
                        <th className="text-right py-1 pr-2">Cotas atuais</th>
                        <th className="text-right py-1 pr-2">Cotas necessárias</th>
                        <th className="text-right py-1">Faltam</th>
                      </tr>
                    </thead>
                    <tbody>
                      {requiredSharesPerFii.map((r) => {
                        const falta = Math.max(0, r.required - r.current)
                        return (
                          <tr key={r.ticker} className="border-b border-bg-elevated last:border-0">
                            <td className="py-1 pr-2 font-medium">{r.ticker}</td>
                            <td className="py-1 pr-2 text-right">{fmtSmall(r.current)}</td>
                            <td className="py-1 pr-2 text-right">{r.required}</td>
                            <td className="py-1 text-right">{falta > 0 ? falta : '✓'}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </details>

      {detailYear && <YearDetailModal year={detailYear} onClose={() => setDetailYear(null)} />}
    </div>
  )
}
