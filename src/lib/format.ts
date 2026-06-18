export const formatBRL = (cents: number): string =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

export const formatMonth = (year: number, month: number): string =>
  `${MONTH_NAMES[month]} de ${year}`

export const currentYearMonth = (): { year: number; month: number } => {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() }
}

export const toMonthString = (year: number, month: number): string =>
  `${year}-${String(month + 1).padStart(2, '0')}`

export const fromMonthString = (str: string): { year: number; month: number } => {
  const [y, m] = str.split('-').map(Number)
  return { year: y ?? new Date().getFullYear(), month: (m ?? 1) - 1 }
}
