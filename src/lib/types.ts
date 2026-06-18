export type Profile = {
  id: string
  name: string
  created_at: string
}

export type Member = {
  id: string
  group_id: string
  member_id: string
  role: 'owner' | 'member'
  joined_at: string
  profiles?: Pick<Profile, 'id' | 'name'>
}

export type Group = {
  id: string
  name: string
  created_by: string
  created_at: string
  group_members?: Member[]
}

export type ExpenseType = 'FIXED' | 'SUBSCRIPTION' | 'INSTALLMENT' | 'VARIABLE'

export type ExpenseVersion = {
  id: string
  expense_id: string
  valid_from: string
  amount: number
}

export type ExpenseSplit = {
  id: string
  expense_id: string
  member_id: string
  percentage: number
}

export type Expense = {
  id: string
  group_id: string
  created_by: string
  name: string
  expense_type: ExpenseType
  start_month: string
  installments: number | null
  archived_at: string | null
  created_at: string
  expense_versions?: ExpenseVersion[]
  expense_splits?: ExpenseSplit[]
}

export type Payment = {
  id: string
  expense_id: string
  member_id: string
  reference_month: string
  amount: number
  is_paid: boolean
  paid_at: string | null
}

export type StatementLine = {
  expenseId: string
  name: string
  type: ExpenseType
  totalAmount: number
  installments: number | null
  installmentIndex: number | null
  amountByMember: Record<string, number>
  payments: Record<string, { is_paid: boolean; paid_at: string | null } | null>
  shared: boolean
}

export type Statement = {
  month: string
  lines: StatementLine[]
  totalByMember: Record<string, number>
  pendingByMember: Record<string, number>
}

export type InvestmentFii = {
  id: string
  ticker: string
  name: string | null
  allocation_pct: number
  price: number | null
  dividend: number | null
  price_updated_at: string | null
}

export type InvestmentHolding = {
  id: string
  ticker: string
  shares: number
  price: number
  purchased_at: string
}

export type InvestmentConfig = {
  monthly_contribution: number
}

export type ProjectionMonth = {
  month: number
  contribution: number
  byFii: Record<string, { sharesBought: number; totalShares: number; value: number; dividends: number }>
  totalValue: number
  dividendsReceived: number
}

export type ProjectionYear = {
  year: number
  totalShares: number
  totalValue: number
  monthlyDividends: number
  cumulativeDividends: number
  byFii: Record<string, { shares: number; value: number; dividends: number; startShares?: number }>
  months: ProjectionMonth[]
}
