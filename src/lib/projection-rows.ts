import { format } from 'date-fns'
import type { Cell, ProjectionResult, Row, RowBreakdownCategory } from 'firefly-cashflow-engine'

export type GroupKey = 'income' | 'variable' | 'bills' | 'payments'

/** Rows that can be expanded: the four groups plus the Balance row (per-account breakdown). */
export type ExpandKey = GroupKey | 'balance' | 'minBeforeIncome' | `other:${string}` | `budget:${string}`

/** Engine rows whose Actual can be broken down by category into transactions. */
export const OTHER_ROW_IDS = ['other-outflows', 'other-income']

export type AccountBalanceRow = NonNullable<ProjectionResult['accountBalances']>['rows'][number]

export interface TableRow {
  key: string
  label: string
  values: number[]
  plan?: number
  actual?: number
  cells?: (Cell | null)[]
  kind: 'group' | 'child' | 'outflow' | 'net' | 'balance' | 'account' | 'cardDetail' | 'otherCategory' | 'budgetMember' | 'minBeforeIncome' | 'cashBeforeIncome'
  groupKey?: GroupKey
  /** Balance row with an account breakdown: the key its expand toggle uses. */
  expandKey?: ExpandKey
  /** Other outflows / Other income category sub-rows: the category with its transactions. */
  category?: RowBreakdownCategory
  /** Budget group rows (a child row with `kind: 'budgetGroup'` in the engine): the Firefly budget behind them. */
  budget?: NonNullable<Row['budget']>
  /** Other category sub-rows: label of the row they break down. */
  parentLabel?: string
  /** Account rows: the engine row they come from. */
  account?: AccountBalanceRow
  /** Card detail sub-rows: which card detail array they show (the card account is in `account`). */
  detail?: 'payment' | 'installments' | 'remaining'
  /** Account rows: which table row they break down (end-of-month Balance or Min. before income). */
  breakdown?: 'balance' | 'minBeforeIncome'
  /** Min. before income row: per month, the day of the lowest balance and the income it precedes. */
  minDates?: (string | null)[]
  incomeDates?: (string | null)[]
  /** Cash before income row: per month, the day of the lowest balance of the non-card accounts. */
  cashDates?: (string | null)[]
}

export const GROUP_LABELS: Record<GroupKey, string> = {
  income: 'Income',
  variable: 'Variable spending',
  bills: 'Subscriptions',
  payments: 'Planned payments',
}

export const GROUP_ORDER: GroupKey[] = ['income', 'variable', 'bills', 'payments']

export const DEFAULT_EXPANDED: GroupKey[] = ['payments']

function monthDate(month: string): Date {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1)
}

/** `2026-11` → `Nov 26` */
export function monthLabel(month: string): string {
  return format(monthDate(month), 'MMM yy')
}

/** `2026-11` → `Nov` */
export function monthShort(month: string): string {
  return format(monthDate(month), 'MMM')
}

/** Column headers: the first column is the partial current month. */
export function columnLabels(months: string[]): string[] {
  return months.map((m, i) => (i === 0 ? `Rest of ${monthShort(m)}` : monthLabel(m)))
}

/** Rows visible in the table given the expanded groups (also used by the CSV). */
export function buildTableRows(result: ProjectionResult, expanded: ReadonlySet<ExpandKey>): TableRow[] {
  const rows: TableRow[] = []
  for (const key of GROUP_ORDER) {
    const section = result[key]
    rows.push({ key, label: GROUP_LABELS[key], values: section.total,
      plan: section.planTotal,
      actual: section.actualTotal,
      kind: 'group', groupKey: key })
    if (expanded.has(key)) {
      for (const r of section.rows) {
        const breakdown = OTHER_ROW_IDS.includes(r.id) && r.breakdown?.length ? r.breakdown : undefined
        const members = r.kind === 'budgetGroup' && r.children?.length ? r.children : undefined
        rows.push({
          key: `${key}:${r.id}`,
          label: r.label,
          values: r.values,
          plan: r.plan,
          actual: r.actual,
          cells: r.cells,
          kind: 'child',
          groupKey: key,
          expandKey: breakdown ? `other:${key}:${r.id}` : members ? `budget:${key}:${r.id}` : undefined,
          budget: r.kind === 'budgetGroup' ? r.budget : undefined,
        })
        if (members && expanded.has(`budget:${key}:${r.id}`)) {
          for (const c of members) {
            rows.push({
              key: `budget:${key}:${r.id}:${c.id}`,
              label: `↳ ${c.label}`,
              values: c.values,
              actual: c.actual,
              kind: 'budgetMember',
              groupKey: key,
            })
          }
        }
        if (breakdown && expanded.has(`other:${key}:${r.id}`)) {
          for (const c of breakdown) {
            rows.push({
              key: `other:${key}:${r.id}:${c.category}`,
              label: `↳ ${c.category}`,
              values: [],
              actual: c.actual,
              kind: 'otherCategory',
              groupKey: key,
              category: c,
              parentLabel: r.label,
            })
          }
        }
      }
    }
  }
  rows.push({
    key: 'outflow',
    label: 'Outflow',
    values: result.outflow,
    plan: result.currentMonth.plan.outflow,
    actual: result.currentMonth.actual.outflow,
    kind: 'outflow',
  })
  rows.push({
    key: 'net',
    label: 'Net',
    values: result.net,
    plan: result.currentMonth.plan.net,
    actual: result.currentMonth.actual.net,
    kind: 'net',
  })
  const accounts = result.accountBalances?.rows ?? []
  rows.push({
    key: 'balance',
    label: 'Balance',
    values: result.balance,
    kind: 'balance',
    expandKey: accounts.length > 0 ? 'balance' : undefined,
  })
  if (accounts.length > 0 && expanded.has('balance')) {
    for (const a of accounts) {
      rows.push({
        key: `account:${a.id}`,
        label: a.kind === 'unassigned' ? 'Unassigned' : a.name,
        values: a.endOfMonthPrimary,
        kind: 'account',
        account: a,
        breakdown: 'balance',
      })
      if (a.card) {
        const c = a.card
        const sub = (detail: NonNullable<TableRow['detail']>, label: string, values: number[]) =>
          rows.push({ key: `cardDetail:${a.id}:${detail}`, label, values, kind: 'cardDetail', account: a, detail })
        sub('payment', '↳ Payment', c.paymentPrimary)
        if (c.hasInstallments) {
          sub('installments', '↳ of which installments', c.installmentsPrimary)
          sub('remaining', '↳ Installments pending', c.installmentsRemainingPrimary)
        }
      }
    }
  }
  rows.push({
    key: 'minBeforeIncome',
    label: 'Min. before income',
    values: result.minBeforeIncome.value,
    kind: 'minBeforeIncome',
    minDates: result.minBeforeIncome.date,
    incomeDates: result.minBeforeIncome.incomeDate,
    expandKey: accounts.length > 0 ? 'minBeforeIncome' : undefined,
  })
  if (accounts.length > 0 && expanded.has('minBeforeIncome')) {
    for (const a of accounts) {
      rows.push({
        key: `minAccount:${a.id}`,
        label: a.kind === 'unassigned' ? 'Unassigned' : a.name,
        values: a.minBeforeIncomePrimary,
        kind: 'account',
        account: a,
        breakdown: 'minBeforeIncome',
        minDates: result.minBeforeIncome.date,
      })
    }
  }
  rows.push({
    key: 'cashBeforeIncome',
    label: 'Cash before income',
    values: result.cashBeforeIncome.value,
    kind: 'cashBeforeIncome',
    cashDates: result.cashBeforeIncome.date,
  })
  return rows
}
