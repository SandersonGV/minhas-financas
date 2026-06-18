import { useInvestmentFiis, useInvestmentHoldings, useFetchPrices } from '../hooks/useInvestments'
import FiiListSection from '../components/investments/FiiListSection'
import HoldingsSection from '../components/investments/HoldingsSection'
import ProjectionSection from '../components/investments/ProjectionSection'
import { Skeleton } from '../components/Skeleton'

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `há ${h}h`
  return `há ${Math.floor(h / 24)}d`
}

export default function InvestimentosPage() {
  const { data: fiis, isLoading: fiisLoading } = useInvestmentFiis()
  const { data: holdings, isLoading: holdingsLoading } = useInvestmentHoldings()
  const fetchPrices = useFetchPrices()

  const lastUpdate = fiis?.reduce<string | null>((latest, f) => {
    if (f.price_updated_at && (!latest || f.price_updated_at > latest)) return f.price_updated_at
    return latest
  }, null)

  if (fiisLoading && holdingsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-serif">Investimentos</h2>
        <div className="flex items-center gap-3">
          {lastUpdate && <span className="text-xs text-muted">Última atualização {timeAgo(lastUpdate)}</span>}
          <button
          onClick={() => {
            const tickers = (fiis ?? []).map((f) => f.ticker)
            if (tickers.length === 0) return
            fetchPrices.mutate(tickers)
          }}
          className="btn-primary text-sm"
          disabled={fetchPrices.isPending || !fiis || fiis.length === 0}
        >
          {fetchPrices.isPending ? 'Atualizando...' : 'Atualizar cotações'}
        </button>
        </div>
      </div>

      <div className="space-y-6">
        <FiiListSection />
        <HoldingsSection />
        <ProjectionSection />
      </div>
    </>
  )
}
