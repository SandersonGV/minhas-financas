import { useState } from 'react'

type Props = {
  onExport: (opts: ExportOptions) => void
  onClose: () => void
  isPending: boolean
}

export type ExportOptions = {
  fromMonth: string
  toMonth: string
  includeIndividual: boolean
  includeArchived: boolean
  summary: boolean
  format: 'xlsx' | 'csv'
}

type PeriodType = '1m' | '6m' | '12m' | 'custom'

const now = new Date()
const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

function addMonths(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function ExportModal({ onExport, onClose, isPending }: Props) {
  const [periodType, setPeriodType] = useState<PeriodType>('1m')
  const [fromMonth, setFromMonth] = useState(addMonths(currentMonth, -5))
  const [toMonth, setToMonth] = useState(currentMonth)
  const [includeIndividual, setIncludeIndividual] = useState(false)
  const [includeArchived, setIncludeArchived] = useState(false)
  const [summary, setSummary] = useState(false)
  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx')

  const handleExport = () => {
    const range = periodType === '1m' ? { fromMonth: currentMonth, toMonth: currentMonth }
      : periodType === '6m' ? { fromMonth: addMonths(currentMonth, -5), toMonth: currentMonth }
      : periodType === '12m' ? { fromMonth: addMonths(currentMonth, -11), toMonth: currentMonth }
      : { fromMonth, toMonth }

    onExport({ ...range, includeIndividual, includeArchived, summary, format })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-bg-card border border-text-muted/10 rounded-2xl p-6 w-full max-w-sm space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-serif font-semibold">Exportar dados</h2>

        <div>
          <p className="text-sm text-muted mb-2">Período</p>
          <div className="grid grid-cols-4 gap-2">
            {([
              { value: '1m', label: '1 mês' },
              { value: '6m', label: '6 meses' },
              { value: '12m', label: '1 ano' },
              { value: 'custom', label: 'Personalizar' },
            ] as { value: PeriodType; label: string }[]).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPeriodType(opt.value)}
                className={`py-2 rounded-xl text-xs font-medium border transition ${
                  periodType === opt.value
                    ? 'bg-accent text-white border-accent'
                    : 'bg-bg-elevated text-muted border-text-muted/20 hover:border-accent/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {periodType === 'custom' && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div>
                <label className="text-xs text-muted block mb-1">De</label>
                <input type="month" value={fromMonth} onChange={(e) => setFromMonth(e.target.value)} className="input text-xs" />
              </div>
              <div>
                <label className="text-xs text-muted block mb-1">Até</label>
                <input type="month" value={toMonth} onChange={(e) => setToMonth(e.target.value)} className="input text-xs" />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input type="checkbox" checked={includeIndividual} onChange={(e) => setIncludeIndividual(e.target.checked)} className="w-4 h-4 rounded accent-accent" />
            <span>Incluir despesas individuais</span>
          </label>
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} className="w-4 h-4 rounded accent-accent" />
            <span>Incluir despesas arquivadas</span>
          </label>
        </div>

        <div>
          <p className="text-sm text-muted mb-2">Formato</p>
          <div className="flex gap-2">
            {([{ value: 'detailed', label: 'Detalhado' }, { value: 'summary', label: 'Resumido' }] as const).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSummary(opt.value === 'summary')}
                className={`flex-1 py-2 rounded-xl text-xs font-medium border transition ${
                  summary === (opt.value === 'summary')
                    ? 'bg-accent text-white border-accent'
                    : 'bg-bg-elevated text-muted border-text-muted/20 hover:border-accent/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm text-muted mb-2">Tipo de arquivo</p>
          <div className="flex gap-2">
            {([{ value: 'xlsx', label: 'XLSX' }, { value: 'csv', label: 'CSV' }] as const).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFormat(opt.value)}
                className={`flex-1 py-2 rounded-xl text-xs font-medium border transition ${
                  format === opt.value
                    ? 'bg-accent text-white border-accent'
                    : 'bg-bg-elevated text-muted border-text-muted/20 hover:border-accent/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="btn-secondary flex-1 text-sm" disabled={isPending}>
            Cancelar
          </button>
          <button type="button" onClick={handleExport} className="btn-primary flex-1 text-sm" disabled={isPending}>
            {isPending ? 'Exportando...' : 'Exportar'}
          </button>
        </div>
      </div>
    </div>
  )
}
