import type { ProjectionYear } from '../../lib/types'

type Props = {
  year: ProjectionYear
  onClose: () => void
}

export default function YearDetailModal({ year, onClose }: Props) {
  const fiis = Object.keys(year.byFii).sort()
  const totalAnnualDividends = fiis.reduce((s, t) => s + (year.byFii[t]?.dividends ?? 0), 0)
  const avgContribution = year.months.reduce((s, m) => s + m.contribution, 0) / 12

  const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const fmtSmall = (v: number) => v.toFixed(2)

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="card w-full max-w-4xl max-h-[90vh] overflow-y-auto space-y-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-serif">Ano {year.year} — Detalhamento</h3>
          <button onClick={onClose} className="btn-secondary text-xs px-3 py-1">Fechar</button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-bg-elevated rounded-xl p-3 text-center">
            <p className="text-xs text-muted">Aporte médio/mês</p>
            <p className="text-lg font-serif">R$ {fmt(avgContribution)}</p>
          </div>
          <div className="bg-bg-elevated rounded-xl p-3 text-center">
            <p className="text-xs text-muted">Valor final</p>
            <p className="text-lg font-serif text-accent">R$ {fmt(year.totalValue)}</p>
          </div>
          <div className="bg-bg-elevated rounded-xl p-3 text-center">
            <p className="text-xs text-muted">Dividendo último mês</p>
            <p className="text-lg font-serif text-success">R$ {fmtSmall(year.monthlyDividends)}</p>
          </div>
          <div className="bg-bg-elevated rounded-xl p-3 text-center">
            <p className="text-xs text-muted">Dividendos no ano</p>
            <p className="text-lg font-serif text-success">R$ {fmt(totalAnnualDividends)}</p>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-2">Mês a mês</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted border-b border-bg-elevated">
                  <th className="text-left py-2 pr-2 sticky left-0 bg-bg-card z-10">Mês</th>
                  <th className="text-right py-2 pr-2">Aporte</th>
                  {fiis.map((t) => (
                    <th key={t} className="text-right py-2 pr-2">{t}<br /><span className="text-muted font-normal">cotas</span></th>
                  ))}
                  {fiis.map((t) => (
                    <th key={t} className="text-right py-2 pr-2 hidden sm:table-cell">{t}<br /><span className="text-muted font-normal">R$</span></th>
                  ))}
                  <th className="text-right py-2 pr-2">Total cotas</th>
                  <th className="text-right py-2">Total R$</th>
                </tr>
              </thead>
              <tbody>
                {year.months.map((m) => {
                  const totalShares = fiis.reduce((s, t) => s + (m.byFii[t]?.totalShares ?? 0), 0)
                  return (
                    <tr key={m.month} className="border-b border-bg-elevated last:border-0">
                      <td className="py-2 pr-2 sticky left-0 bg-bg-card z-10 font-medium">Mês {m.month}</td>
                      <td className="py-2 pr-2 text-right">R$ {fmtSmall(m.contribution)}</td>
                      {fiis.map((t) => (
                        <td key={t} className="py-2 pr-2 text-right text-muted">{m.byFii[t] ? fmtSmall(m.byFii[t].totalShares) : '-'}</td>
                      ))}
                      {fiis.map((t) => (
                        <td key={t} className="py-2 pr-2 text-right text-muted hidden sm:table-cell">R$ {m.byFii[t] ? fmtSmall(m.byFii[t].value) : '-'}</td>
                      ))}
                      <td className="py-2 pr-2 text-right">{fmtSmall(totalShares)}</td>
                      <td className="py-2 text-right text-accent">R$ {fmt(m.totalValue)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-2">Resumo por FII no ano</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted border-b border-bg-elevated">
                  <th className="text-left py-2 pr-2">FII</th>
                  <th className="text-right py-2 pr-2">Cotas início</th>
                  <th className="text-right py-2 pr-2">Cotas fim</th>
                  <th className="text-right py-2 pr-2">Valor final</th>
                  <th className="text-right py-2 pr-2">Compradas</th>
                  <th className="text-right py-2">Dividendos</th>
                </tr>
              </thead>
              <tbody>
                {fiis.map((ticker) => {
                  const f = year.byFii[ticker]
                  const boughtInYear = year.months.reduce((s, m) => s + (m.byFii[ticker]?.sharesBought ?? 0), 0)
                  const startShares = f?.startShares ?? 0
                  return (
                    <tr key={ticker} className="border-b border-bg-elevated last:border-0">
                      <td className="py-2 pr-2 font-medium">{ticker}</td>
                      <td className="py-2 pr-2 text-right">{fmtSmall(startShares)}</td>
                      <td className="py-2 pr-2 text-right">{fmtSmall(f.shares)}</td>
                      <td className="py-2 pr-2 text-right">R$ {fmt(f.value)}</td>
                      <td className="py-2 pr-2 text-right">{fmtSmall(boughtInYear)}</td>
                      <td className="py-2 text-right text-success">R$ {fmt(f.dividends)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted mt-2">
            * Cotas no início do ano representam o saldo vindo de compras realizadas + aportes de anos anteriores.
          </p>
        </div>
      </div>
    </div>
  )
}
