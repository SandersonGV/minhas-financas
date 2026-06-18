import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { toast } from '../lib/toast'
import type { InvestmentFii, InvestmentHolding, InvestmentConfig, ProjectionYear, ProjectionMonth } from '../lib/types'

// --- FIIs ---
function fiiKey(userId: string | null) { return ['investment-fiis', userId] }

export function useInvestmentFiis() {
  const user = useAuthStore((s) => s.user)
  return useQuery({
    queryKey: fiiKey(user?.id ?? null),
    queryFn: async () => {
      const { data } = await supabase.from('investment_fiis').select('*').eq('user_id', user!.id).order('ticker')
      return (data ?? []) as InvestmentFii[]
    },
    enabled: !!user,
  })
}

export function useUpsertFii() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  return useMutation({
    mutationFn: async (fii: { ticker: string; name?: string; allocation_pct: number; price?: number; dividend?: number }) => {
      const { error } = await supabase.from('investment_fiis').upsert({
        user_id: user!.id,
        ticker: fii.ticker.toUpperCase(),
        name: fii.name ?? null,
        allocation_pct: fii.allocation_pct,
        price: fii.price ?? null,
        dividend: fii.dividend ?? null,
      }, { onConflict: 'user_id,ticker' })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['investment-fiis'] }); toast('FII salvo!', 'success') },
    onError: (err) => toast(err instanceof Error ? err.message : 'Erro ao salvar FII', 'error'),
  })
}

export function useDeleteFii() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('investment_fiis').delete().eq('user_id', user!.id).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['investment-fiis'] }); toast('FII removido.', 'success') },
    onError: () => toast('Erro ao remover FII', 'error'),
  })
}

export function useUpdateFiiPrice() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  return useMutation({
    mutationFn: async ({ id, price, dividend }: { id: string; price: number; dividend: number }) => {
      const { error } = await supabase.from('investment_fiis').update({
        price, dividend, price_updated_at: new Date().toISOString(),
      }).eq('user_id', user!.id).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['investment-fiis'] }),
  })
}

// --- Holdings ---
function holdingsKey(userId: string | null) { return ['investment-holdings', userId] }

export function useInvestmentHoldings() {
  const user = useAuthStore((s) => s.user)
  return useQuery({
    queryKey: holdingsKey(user?.id ?? null),
    queryFn: async () => {
      const { data } = await supabase.from('investment_holdings').select('*').eq('user_id', user!.id).order('purchased_at', { ascending: false })
      return (data ?? []) as InvestmentHolding[]
    },
    enabled: !!user,
  })
}

export function useAddHolding() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (h: { ticker: string; shares: number; price: number; purchased_at: string }) => {
      const user = useAuthStore.getState().user
      const { error } = await supabase.from('investment_holdings').insert({
        user_id: user!.id, ticker: h.ticker.toUpperCase(), shares: h.shares, price: h.price, purchased_at: h.purchased_at,
      })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['investment-holdings'] }); toast('Compra registrada!', 'success') },
    onError: () => toast('Erro ao registrar compra', 'error'),
  })
}

export function useDeleteHolding() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('investment_holdings').delete().eq('user_id', user!.id).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['investment-holdings'] }); toast('Compra removida.', 'success') },
    onError: () => toast('Erro ao remover compra', 'error'),
  })
}

// --- Config ---
function configKey(userId: string | null) { return ['investment-config', userId] }

export function useInvestmentConfig() {
  const user = useAuthStore((s) => s.user)
  return useQuery({
    queryKey: configKey(user?.id ?? null),
    queryFn: async () => {
      const { data } = await supabase.from('investment_config').select('*').eq('user_id', user!.id).maybeSingle()
      return (data ?? { monthly_contribution: 2000 }) as InvestmentConfig
    },
    enabled: !!user,
  })
}

export function useUpdateConfig() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  return useMutation({
    mutationFn: async (monthly_contribution: number) => {
      const { error } = await supabase.from('investment_config').upsert({
        user_id: user!.id, monthly_contribution,
      }, { onConflict: 'user_id' })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['investment-config'] }); toast('Aporte atualizado!', 'success') },
    onError: () => toast('Erro ao atualizar aporte', 'error'),
  })
}

// --- Fetch prices from API ---
export function useFetchPrices() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  return useMutation({
    mutationFn: async (tickers: string[]) => {
      const token = import.meta.env.VITE_BRAPI_KEY || ''

      const responses = await Promise.all(
        tickers.map((ticker) =>
          fetch(`https://brapi.dev/api/quote/${ticker}?token=${token}&range=1d&interval=1d`)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ),
      )

      const results = responses.flatMap((json) => (json?.results ? json.results : []))

      const updates = results.map((r: any) => {
        const dividend = r.dividendsData?.lastTwelveMonths?.dividends ?? r.dividendsData?.yearDividends ?? null
        return {
          id: '', ticker: r.symbol,
          price: r.regularMarketPrice ?? r.regularMarketDayHigh ?? null,
          dividend: dividend ?? null,
        }
      })

      for (const u of updates) {
        if (u.price != null) {
          const payload: Record<string, unknown> = {
            price: u.price, price_updated_at: new Date().toISOString(),
          }
          if (u.dividend != null) payload.dividend = u.dividend
          const { error } = await supabase.from('investment_fiis').update(payload).eq('user_id', user!.id).eq('ticker', u.ticker)
          if (error) console.error(error)
        }
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['investment-fiis'] }); toast('Cotações atualizadas!', 'success') },
    onError: (err) => toast(err instanceof Error ? err.message : 'Erro ao atualizar cotações', 'error'),
  })
}

// --- Normalize allocations ---
export function useNormalizeAllocations() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (updates: { id: string; allocation_pct: number }[]) => {
      const { error } = await supabase.from('investment_fiis').upsert(updates, { onConflict: 'id' })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['investment-fiis'] }); toast('Alocações ajustadas!', 'success') },
    onError: () => toast('Erro ao ajustar alocações', 'error'),
  })
}

// --- Projection ---
export function computeProjection(
  fiis: InvestmentFii[],
  holdings: InvestmentHolding[],
  monthlyContribution: number,
  years: number,
  reinvest: boolean,
): ProjectionYear[] {
  const activeFiis = fiis.filter((f): f is typeof f & { price: number; dividend: number } => f.price != null && f.price > 0 && f.dividend != null)
  if (activeFiis.length === 0) return []

  const totalAlloc = activeFiis.reduce((s, f) => s + f.allocation_pct, 0)
  if (totalAlloc === 0) return []

  const currentShares: Record<string, number> = {}
  for (const h of holdings) {
    currentShares[h.ticker] = (currentShares[h.ticker] ?? 0) + h.shares
  }

  const result: ProjectionYear[] = []
  let cumulativeDividends = 0
  const residualByFii: Record<string, number> = {}

  for (let year = 1; year <= years; year++) {
    const months: ProjectionMonth[] = []
    let contributionCurrent = monthlyContribution

    for (let m = 1; m <= 12; m++) {
      let totalValue = 0
      let dividendsReceived = 0
      const byFii: ProjectionMonth['byFii'] = {}

      for (const fii of activeFiis) {
        const baseShares = currentShares[fii.ticker] ?? 0
        const alloc = contributionCurrent * (fii.allocation_pct / totalAlloc)
        const available = alloc + (residualByFii[fii.ticker] ?? 0)
        const newShares = Math.floor(available / fii.price)
        const spent = newShares * fii.price
        residualByFii[fii.ticker] = Math.round((available - spent) * 100) / 100
        const newTotal = baseShares + newShares
        const dividends = newTotal * fii.dividend

        currentShares[fii.ticker] = newTotal
        totalValue += newTotal * fii.price
        dividendsReceived += dividends

        byFii[fii.ticker] = {
          sharesBought: Math.round(newShares * 100) / 100,
          totalShares: Math.round(newTotal * 100) / 100,
          value: Math.round(newTotal * fii.price * 100) / 100,
          dividends: Math.round(dividends * 100) / 100,
        }
      }

      cumulativeDividends += dividendsReceived

      months.push({
        month: m,
        contribution: Math.round(contributionCurrent * 100) / 100,
        byFii,
        totalValue: Math.round(totalValue * 100) / 100,
        dividendsReceived: Math.round(dividendsReceived * 100) / 100,
      })

      if (reinvest) contributionCurrent = monthlyContribution + dividendsReceived
    }

    const lastMonth = months[11]
    let totalShares = 0
    const byFiiSummary: ProjectionYear['byFii'] = {}

    for (const fii of activeFiis) {
      const s = currentShares[fii.ticker] ?? 0
      totalShares += s
      const m0 = months[0].byFii[fii.ticker]
      const startShares = m0 ? Math.round((m0.totalShares - m0.sharesBought) * 100) / 100 : 0
      byFiiSummary[fii.ticker] = {
        shares: Math.round(s * 100) / 100,
        value: Math.round(s * fii.price * 100) / 100,
        startShares,
        dividends: months.reduce((sum, mo) => sum + (mo.byFii[fii.ticker]?.dividends ?? 0), 0),
      }
      // round after sum
      byFiiSummary[fii.ticker].dividends = Math.round(byFiiSummary[fii.ticker].dividends * 100) / 100
    }

    result.push({
      year,
      totalShares: Math.round(totalShares * 100) / 100,
      totalValue: lastMonth.totalValue,
      monthlyDividends: lastMonth.dividendsReceived,
      cumulativeDividends: Math.round(cumulativeDividends * 100) / 100,
      byFii: byFiiSummary,
      months,
    })
  }

  return result
}
