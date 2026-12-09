import type { Cell, ProjectionResult, RangeMode } from 'firefly-cashflow-engine'
import { formatCurrency } from '../../lib/format-currency'
import type { AccountBalanceRow, TableRow } from '../../lib/projection-rows'

export const fontFamily = "'Roboto', sans-serif"
export const HORIZON_PRESETS = [6, 12, 24, 36]
export const RANGE_MODES: RangeMode[] = ['min', 'mid', 'max']

export const mutedStyle: React.CSSProperties = { color: '#9aa0a6', fontSize: '13px', fontFamily }

export const buttonStyle: React.CSSProperties = {
  background: 'none',
  border: '1px solid #3c4043',
  borderRadius: '4px',
  color: '#e8eaed',
  cursor: 'pointer',
  padding: '4px 12px',
  fontFamily,
  fontSize: '13px',
}

export function cellTitle(cell: Cell | null | undefined, fmt: (n: number) => string): string | undefined {
  if (!cell) return undefined
  const parts: string[] = []
  if (cell.manual) parts.push('Manual override')
  if (cell.estimated) parts.push('Estimated')
  if (cell.range) parts.push(`Range: ${fmt(cell.range.min)}–${fmt(cell.range.max)}`)
  if (cell.dates?.length) parts.push(`Dates: ${cell.dates.join(', ')}`)
  if (cell.itemIds?.length) parts.push(`Items: ${cell.itemIds.join(', ')}`)
  if (cell.scheduleFrom?.length) parts.push(`Schedule stretch from ${cell.scheduleFrom.join(', ')}`)
  return parts.length ? parts.join(' · ') : undefined
}

/** Tooltip of a Min. before income cell: the day of the lowest total balance and the income it precedes. */
export function minBeforeIncomeTitle(date: string | null | undefined, incomeDate: string | null | undefined): string {
  const on = date ? ` on ${date}` : ''
  if (incomeDate) return `Lowest total balance${on} before the income of ${incomeDate}`
  if (date) return `Lowest total balance on ${date} (no income this month)`
  return "Lowest total balance before the month's income (no income this month)"
}

/** Tooltip of a Cash before income cell: the day of the lowest balance of the accounts that are not cards. */
export function cashBeforeIncomeTitle(date: string | null | undefined): string {
  return `Lowest cash (accounts without cards) ${date ? `on ${date}` : 'at the start of the month'} before the month's income`
}

export const NEGATIVE_COLOR = '#f28b82'
export const SELECTED_BG = 'rgba(138, 180, 248, 0.12)'
export const SELECTED_BORDER = '2px solid #8ab4f8'
export const BALANCE_BG = '#252525'
export const ACCOUNT_BG = '#222'

/** Negative balances are red; a card going negative is just its debt, so it stays neutral. */
export function isNegativeBalance(row: TableRow, value: number): boolean {
  if (value >= 0) return false
  if (row.kind === 'balance' || row.kind === 'minBeforeIncome' || row.kind === 'cashBeforeIncome') return true
  return row.kind === 'account' && row.account?.kind !== 'card'
}

/** Indented, smaller sub-rows: card detail, categories of Other rows and member categories of a budget group. */
export function isDetailKind(row: TableRow): boolean {
  return row.kind === 'cardDetail' || row.kind === 'otherCategory' || row.kind === 'budgetMember'
}

export function valueCellStyle(row: TableRow, value: number, cell: Cell | null | undefined): React.CSSProperties {
  const style: React.CSSProperties = {
    padding: '6px 10px',
    textAlign: 'right',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    color: isDetailKind(row) ? '#9aa0a6' : row.kind === 'child' || row.kind === 'account' ? '#bdc1c6' : '#e8eaed',
    fontWeight: row.kind === 'child' || row.kind === 'account' || isDetailKind(row) ? 400 : 500,
    fontSize: isDetailKind(row) ? '12px' : undefined,
  }
  if (isNegativeBalance(row, value)) style.color = NEGATIVE_COLOR
  if (cell?.estimated) style.color = '#f9ab00'
  if (cell?.manual) {
    style.textDecoration = 'underline dotted'
    style.textUnderlineOffset = '3px'
  }
  if (cell?.range) style.cursor = 'help'
  return style
}

export function accountMoney(n: number, currency: string, result: ProjectionResult): string {
  const { code, decimalPlaces } = result.currency
  return formatCurrency(n, currency, currency === code ? decimalPlaces : 2)
}

/** Amount in the account's own currency, only when it differs from the primary one. */
export function accountCellTitle(a: AccountBalanceRow, i: number, result: ProjectionResult): string | undefined {
  if (a.currency === result.currency.code) return undefined
  return accountMoney(a.endOfMonth[i], a.currency, result)
}

/** Min. before income breakdown cell: the amount in the account currency and the moment of the lowest total. */
export function accountMinCellTitle(a: AccountBalanceRow, i: number, date: string | null | undefined, result: ProjectionResult): string {
  return `${accountMoney(a.minBeforeIncome[i], a.currency, result)} ${date ? `on ${date}` : 'at the start of the month'}`
}

/** Card detail cell: the amount in the card currency, only when it differs from the primary one. */
export function cardDetailCellTitle(row: TableRow, i: number, result: ProjectionResult): string | undefined {
  const a = row.account!
  if (a.currency === result.currency.code || !a.card) return undefined
  const c = a.card
  const values = row.detail === 'payment' ? c.payment : row.detail === 'installments' ? c.installments : c.installmentsRemaining
  return accountMoney(values[i], a.currency, result)
}

export function accountLabelTitle(a: AccountBalanceRow, result: ProjectionResult): string {
  const { code, decimalPlaces } = result.currency
  const parts = [`Today: ${accountMoney(a.start, a.currency, result)}`]
  if (a.minDate) parts.push(`Minimum: ${formatCurrency(a.minPrimary, code, decimalPlaces)} on ${a.minDate}`)
  return parts.join(' · ')
}

/** Tooltip (`title`) the table puts on the value cell of `row` for month `i`; the mobile list shows the same text on tap. */
export function rowCellTitle(row: TableRow, i: number, result: ProjectionResult, fmt: (n: number) => string): string | undefined {
  if (row.kind === 'budgetMember') return undefined
  if (isDetailKind(row)) return cardDetailCellTitle(row, i, result)
  if (row.kind === 'account') {
    return row.breakdown === 'minBeforeIncome'
      ? accountMinCellTitle(row.account!, i, row.minDates?.[i], result)
      : accountCellTitle(row.account!, i, result)
  }
  if (row.kind === 'minBeforeIncome') return minBeforeIncomeTitle(row.minDates?.[i], row.incomeDates?.[i])
  if (row.kind === 'cashBeforeIncome') return cashBeforeIncomeTitle(row.cashDates?.[i])
  return cellTitle(row.cells?.[i], fmt)
}

/** Text of a value cell: zero shows as a dash except on rows where zero is meaningful. */
export function rowCellText(row: TableRow, v: number, fmt: (n: number) => string): string {
  const isAccount = row.kind === 'account'
  const zeroDash =
    v === 0 && row.kind !== 'net' && row.kind !== 'balance' && row.kind !== 'minBeforeIncome' && row.kind !== 'cashBeforeIncome' && (!isAccount || isDetailKind(row))
  return zeroDash ? '–' : fmt(v)
}

export function isOutflowRow(row: TableRow): boolean {
  return row.kind === 'outflow' || (row.groupKey !== undefined && row.groupKey !== 'income')
}

