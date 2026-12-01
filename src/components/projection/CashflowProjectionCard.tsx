import { Fragment, useMemo, useState } from 'react'
import type { Cell, CashflowConfig, ProjectionResult, RangeMode, ScopeNote } from 'firefly-cashflow-engine'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import type { UseProjectionResult } from '../../hooks/useProjection'
import { formatCurrency } from '../../lib/format-currency'
import { exportProjectionCSV } from '../../lib/projection-csv'
import { buildTableRows, columnLabels, DEFAULT_EXPANDED, monthLabel } from '../../lib/projection-rows'
import type { AccountBalanceRow, ExpandKey, TableRow } from '../../lib/projection-rows'
import { WarningChip } from '../ui/WarningChip'
import { OtherBreakdownDrawer } from './OtherBreakdownDrawer'
import type { OtherBreakdownSelection } from './OtherBreakdownDrawer'
import { WarningsSection } from './WarningsSection'
import { ProjectionSettingsPanel } from './ProjectionSettingsPanel'

export interface CashflowProjectionCardProps {
  projection: UseProjectionResult
  baseUrl: string
  token: string
}

const fontFamily = "'Roboto', sans-serif"
const HORIZON_PRESETS = [6, 12, 24, 36]
const RANGE_MODES: RangeMode[] = ['min', 'mid', 'max']

const panelStyle: React.CSSProperties = {
  backgroundColor: '#1e1e1e',
  border: '1px solid #3c4043',
  borderRadius: '8px',
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  fontFamily,
}

const mutedStyle: React.CSSProperties = { color: '#9aa0a6', fontSize: '13px', fontFamily }

const buttonStyle: React.CSSProperties = {
  background: 'none',
  border: '1px solid #3c4043',
  borderRadius: '4px',
  color: '#e8eaed',
  cursor: 'pointer',
  padding: '4px 12px',
  fontFamily,
  fontSize: '13px',
}

function GearIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.14,12.94c0.04-0.3,0.06-0.61,0.06-0.94c0-0.32-0.02-0.64-0.07-0.94l2.03-1.58c0.18-0.14,0.23-0.41,0.12-0.61l-1.92-3.32c-0.12-0.22-0.37-0.29-0.59-0.22l-2.39,0.96c-0.5-0.38-1.03-0.7-1.62-0.94L14.4,2.81c-0.04-0.24-0.24-0.41-0.48-0.41h-3.84c-0.24,0-0.43,0.17-0.47,0.41L9.25,5.35C8.66,5.59,8.12,5.92,7.63,6.29L5.24,5.33c-0.22-0.08-0.47,0-0.59,0.22L2.74,8.87C2.62,9.08,2.66,9.34,2.86,9.48l2.03,1.58C4.84,11.36,4.8,11.69,4.8,12s0.02,0.64,0.07,0.94l-2.03,1.58c-0.18,0.14-0.23,0.41-0.12,0.61l1.92,3.32c0.12,0.22,0.37,0.29,0.59,0.22l2.39-0.96c0.5,0.38,1.03,0.7,1.62,0.94l0.36,2.54c0.05,0.24,0.24,0.41,0.48,0.41h3.84c0.24,0,0.44-0.17,0.47-0.41l0.36-2.54c0.59-0.24,1.13-0.56,1.62-0.94l2.39,0.96c0.22,0.08,0.47,0,0.59-0.22l1.92-3.32c0.12-0.22,0.07-0.47-0.12-0.61L19.14,12.94z M12,15.6c-1.98,0-3.6-1.62-3.6-3.6s1.62-3.6,3.6-3.6s3.6,1.62,3.6,3.6S13.98,15.6,12,15.6z" />
    </svg>
  )
}

function Skeleton() {
  return (
    <div data-testid="projection-skeleton" aria-busy="true" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} style={{ height: '20px', borderRadius: '4px', backgroundColor: '#2a2a2a', width: `${100 - i * 8}%` }} />
      ))}
    </div>
  )
}

function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: T[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} style={{ display: 'inline-flex' }}>
      {options.map((opt, i) => {
        const active = opt === value
        return (
          <button
            key={String(opt)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt)}
            style={{
              ...buttonStyle,
              padding: '4px 10px',
              borderRadius: i === 0 ? '4px 0 0 4px' : i === options.length - 1 ? '0 4px 4px 0' : 0,
              marginLeft: i === 0 ? 0 : '-1px',
              backgroundColor: active ? '#8ab4f833' : 'transparent',
              color: active ? '#8ab4f8' : '#e8eaed',
              borderColor: active ? '#8ab4f8' : '#3c4043',
              position: active ? 'relative' : 'static',
            }}
          >
            {opt}
          </button>
        )
      })}
    </div>
  )
}

function HorizonInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  // Local draft so the field can be cleared while typing; it resyncs when the value changes elsewhere.
  const [text, setText] = useState(String(value))
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    setText(String(value))
  }
  return (
    <input
      type="number"
      min={1}
      max={60}
      aria-label="Horizon months"
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const n = Number(e.target.value)
        if (e.target.value !== '' && Number.isInteger(n) && n >= 1 && n <= 60) onChange(n)
      }}
      onBlur={() => setText(String(value))}
      style={{
        width: '60px',
        backgroundColor: '#121212',
        color: '#e8eaed',
        border: '1px solid #3c4043',
        borderRadius: '4px',
        padding: '4px 6px',
        fontFamily,
        fontSize: '13px',
      }}
    />
  )
}

// ─── Table ────────────────────────────────────────────────────────────────────

function cellTitle(cell: Cell | null | undefined, fmt: (n: number) => string): string | undefined {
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
function minBeforeIncomeTitle(date: string | null | undefined, incomeDate: string | null | undefined): string {
  const on = date ? ` on ${date}` : ''
  if (incomeDate) return `Lowest total balance${on} before the income of ${incomeDate}`
  if (date) return `Lowest total balance on ${date} (no income this month)`
  return "Lowest total balance before the month's income (no income this month)"
}

/** Tooltip of a Cash before income cell: the day of the lowest balance of the accounts that are not cards. */
function cashBeforeIncomeTitle(date: string | null | undefined): string {
  return `Lowest cash (accounts without cards) ${date ? `on ${date}` : 'at the start of the month'} before the month's income`
}

const NEGATIVE_COLOR = '#f28b82'
const BALANCE_BG = '#252525'
const ACCOUNT_BG = '#222'

/** Negative balances are red; a card going negative is just its debt, so it stays neutral. */
function isNegativeBalance(row: TableRow, value: number): boolean {
  if (value >= 0) return false
  if (row.kind === 'balance' || row.kind === 'minBeforeIncome' || row.kind === 'cashBeforeIncome') return true
  return row.kind === 'account' && row.account?.kind !== 'card'
}

/** Indented, smaller sub-rows: card detail, categories of Other rows and member categories of a budget group. */
function isDetailKind(row: TableRow): boolean {
  return row.kind === 'cardDetail' || row.kind === 'otherCategory' || row.kind === 'budgetMember'
}

function valueCellStyle(row: TableRow, value: number, cell: Cell | null | undefined): React.CSSProperties {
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

function isOutflowRow(row: TableRow): boolean {
  return row.kind === 'outflow' || (row.groupKey !== undefined && row.groupKey !== 'income')
}

/** Plan or Actual cell of the current month; Actual turns red when an outflow row exceeds its plan. */
function PlanActualCell({
  testId,
  row,
  value,
  fmt,
  overPlan = false,
}: {
  testId: 'plan' | 'actual'
  row: TableRow
  value: number | undefined
  fmt: (n: number) => string
  overPlan?: boolean
}) {
  if (value === undefined) {
    // A member category of a budget group has no plan of its own (it is in the group row): not applicable.
    return (
      <td data-testid={`projection-${testId}-cell`} style={row.kind === 'budgetMember' ? { ...valueCellStyle(row, 0, null) } : undefined}>
        {row.kind === 'budgetMember' ? '—' : null}
      </td>
    )
  }
  const over = overPlan && isOutflowRow(row) && row.plan !== undefined && value > row.plan + 0.005
  const style = valueCellStyle(row, value, null)
  if (over) style.color = '#f28b82'
  return (
    <td
      data-testid={`projection-${testId}-cell`}
      data-over-plan={over ? 'true' : undefined}
      title={over ? `Over plan by ${fmt(value - row.plan!)}` : undefined}
      style={style}
    >
      {value === 0 && row.kind !== 'net' ? '–' : fmt(value)}
    </td>
  )
}

function accountMoney(n: number, currency: string, result: ProjectionResult): string {
  const { code, decimalPlaces } = result.currency
  return formatCurrency(n, currency, currency === code ? decimalPlaces : 2)
}

/** Amount in the account's own currency, only when it differs from the primary one. */
function accountCellTitle(a: AccountBalanceRow, i: number, result: ProjectionResult): string | undefined {
  if (a.currency === result.currency.code) return undefined
  return accountMoney(a.endOfMonth[i], a.currency, result)
}

/** Min. before income breakdown cell: the amount in the account currency and the moment of the lowest total. */
function accountMinCellTitle(a: AccountBalanceRow, i: number, date: string | null | undefined, result: ProjectionResult): string {
  return `${accountMoney(a.minBeforeIncome[i], a.currency, result)} ${date ? `on ${date}` : 'at the start of the month'}`
}

/** Card detail cell: the amount in the card currency, only when it differs from the primary one. */
function cardDetailCellTitle(row: TableRow, i: number, result: ProjectionResult): string | undefined {
  const a = row.account!
  if (a.currency === result.currency.code || !a.card) return undefined
  const c = a.card
  const values = row.detail === 'payment' ? c.payment : row.detail === 'installments' ? c.installments : c.installmentsRemaining
  return accountMoney(values[i], a.currency, result)
}

function accountLabelTitle(a: AccountBalanceRow, result: ProjectionResult): string {
  const { code, decimalPlaces } = result.currency
  const parts = [`Today: ${accountMoney(a.start, a.currency, result)}`]
  if (a.minDate) parts.push(`Minimum: ${formatCurrency(a.minPrimary, code, decimalPlaces)} on ${a.minDate}`)
  return parts.join(' · ')
}

/** Label of a budget group row: a discreet «presupuesto» tag and, when it has rollover, a small note (already in the plan). */
function BudgetTag({ budget, fmt }: { budget: NonNullable<TableRow['budget']>; fmt: (n: number) => string }) {
  return (
    <>
      <span
        data-testid="budget-group-tag"
        style={{ marginLeft: '6px', padding: '0 6px', border: '1px solid #3c4043', borderRadius: '8px', color: '#9aa0a6', fontSize: '11px' }}
      >
        presupuesto
      </span>
      {budget.rollover ? (
        <span data-testid="budget-group-rollover" title={`Incluye ${fmt(budget.rollover)} de rollover`} style={{ marginLeft: '6px', color: '#9aa0a6', fontSize: '11px' }}>
          incluye {fmt(budget.rollover)} de rollover
        </span>
      ) : null}
    </>
  )
}

function ProjectionTable({
  result,
  expanded,
  onToggle,
  onSelectCategory,
}: {
  result: ProjectionResult
  expanded: ReadonlySet<ExpandKey>
  onToggle: (key: ExpandKey) => void
  onSelectCategory: (selection: OtherBreakdownSelection) => void
}) {
  const rows = useMemo(() => buildTableRows(result, expanded), [result, expanded])
  const labels = columnLabels(result.months)
  const { code, decimalPlaces } = result.currency
  const fmt = (n: number) => formatCurrency(n, code, decimalPlaces)

  const headStyle: React.CSSProperties = { padding: '6px 10px', textAlign: 'right', color: '#9aa0a6', fontWeight: 500, whiteSpace: 'nowrap' }
  const separator: React.CSSProperties = { borderRight: '1px solid #3c4043' }

  const stickyBase: React.CSSProperties = {
    position: 'sticky',
    left: 0,
    zIndex: 1,
    backgroundColor: '#1e1e1e',
    padding: '6px 10px',
    textAlign: 'left',
    whiteSpace: 'nowrap',
    minWidth: '170px',
    borderRight: '1px solid #3c4043',
  }

  return (
    <div data-testid="projection-table-scroll" style={{ overflowX: 'auto', border: '1px solid #3c4043', borderRadius: '6px' }}>
      <table style={{ borderCollapse: 'collapse', fontSize: '13px', fontFamily, width: '100%' }}>
        <thead>
          <tr>
            <th scope="col" rowSpan={2} style={{ ...stickyBase, color: '#9aa0a6', fontWeight: 500 }}>
              {code}
            </th>
            <th
              scope="colgroup"
              colSpan={3}
              data-testid="projection-column"
              style={{ ...headStyle, textAlign: 'center', borderBottom: '1px solid #3c4043', ...separator }}
            >
              {monthLabel(result.months[0])}
            </th>
            {labels.slice(1).map((l, i) => (
              <th key={result.months[i + 1]} scope="col" rowSpan={2} data-testid="projection-column" style={headStyle}>
                {l}
              </th>
            ))}
          </tr>
          <tr style={{ borderBottom: '1px solid #3c4043' }}>
            <th scope="col" data-testid="projection-col-plan" style={headStyle}>
              Plan
            </th>
            <th scope="col" data-testid="projection-col-actual" style={headStyle}>
              Actual
            </th>
            <th scope="col" data-testid="projection-col-pending" style={{ ...headStyle, ...separator }}>
              Pending
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const toggleKey: ExpandKey | undefined = row.kind === 'group' ? row.groupKey : row.expandKey
            const open = toggleKey !== undefined && expanded.has(toggleKey)
            const isAccount = row.kind === 'account'
            const isDetail = isDetailKind(row)
            const rowBg = row.kind === 'balance' || row.kind === 'minBeforeIncome' || row.kind === 'cashBeforeIncome' ? BALANCE_BG : isAccount ? ACCOUNT_BG : undefined
            return (
              <tr
                key={row.key}
                data-testid={`projection-row-${row.key}`}
                style={{
                  borderTop: row.kind === 'outflow' ? '1px solid #3c4043' : undefined,
                  backgroundColor: rowBg,
                }}
              >
                <th
                  scope="row"
                  style={{
                    ...stickyBase,
                    backgroundColor: rowBg ?? '#1e1e1e',
                    color: isDetail ? '#9aa0a6' : row.kind === 'child' || isAccount ? '#bdc1c6' : '#e8eaed',
                    fontWeight: row.kind === 'child' || isAccount || isDetail ? 400 : 500,
                    fontSize: isDetail ? '12px' : undefined,
                    paddingLeft: isDetail ? '42px' : row.kind === 'child' || isAccount ? '26px' : '10px',
                  }}
                  title={isAccount ? accountLabelTitle(row.account!, result) : undefined}
                >
                  {row.kind === 'otherCategory' ? (
                    <button
                      type="button"
                      onClick={() => onSelectCategory({ rowLabel: row.parentLabel ?? '', category: row.category! })}
                      aria-label={`Show transactions of ${row.category!.category}`}
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', fontFamily, fontSize: '12px', textAlign: 'left' }}
                    >
                      {row.label}
                    </button>
                  ) : toggleKey !== undefined ? (
                    <>
                    <button
                      type="button"
                      onClick={() => onToggle(toggleKey)}
                      aria-expanded={open}
                      aria-label={`${open ? 'Collapse' : 'Expand'} ${row.label}`}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        color: 'inherit',
                        fontFamily,
                        fontSize: '13px',
                        fontWeight: 500,
                      }}
                    >
                      <span aria-hidden="true" style={{ color: '#9aa0a6', marginRight: '6px' }}>
                        {open ? '▼' : '▶'}
                      </span>
                      {row.label}
                    </button>
                    {row.budget && <BudgetTag budget={row.budget} fmt={fmt} />}
                    </>
                  ) : (
                    <>
                      {row.label}
                      {row.budget && <BudgetTag budget={row.budget} fmt={fmt} />}
                      {isAccount && row.account?.kind === 'card' && (
                        <span
                          data-testid="account-card-tag"
                          style={{ marginLeft: '6px', padding: '0 6px', border: '1px solid #3c4043', borderRadius: '8px', color: '#9aa0a6', fontSize: '11px' }}
                        >
                          card
                        </span>
                      )}
                    </>
                  )}
                </th>
                <PlanActualCell testId="plan" row={row} value={row.plan} fmt={fmt} />
                <PlanActualCell testId="actual" row={row} value={row.actual} fmt={fmt} overPlan />
                {row.kind === 'otherCategory' && result.months.map((m, i) => (
                  <td key={m} style={i === 0 ? { ...valueCellStyle(row, 0, null), ...separator } : valueCellStyle(row, 0, null)} />
                ))}
                {row.values.map((v, i) => {
                  const cell = row.cells?.[i]
                  return (
                    <td
                      key={result.months[i]}
                      title={
                        row.kind === 'budgetMember'
                          ? undefined
                          : isDetail
                          ? cardDetailCellTitle(row, i, result)
                          : isAccount
                          ? row.breakdown === 'minBeforeIncome'
                            ? accountMinCellTitle(row.account!, i, row.minDates?.[i], result)
                            : accountCellTitle(row.account!, i, result)
                          : row.kind === 'minBeforeIncome'
                            ? minBeforeIncomeTitle(row.minDates?.[i], row.incomeDates?.[i])
                            : row.kind === 'cashBeforeIncome'
                              ? cashBeforeIncomeTitle(row.cashDates?.[i])
                              : cellTitle(cell, fmt)
                      }
                      data-manual={cell?.manual ? 'true' : undefined}
                      data-estimated={cell?.estimated ? 'true' : undefined}
                      data-range={cell?.range ? 'true' : undefined}
                      data-negative={isNegativeBalance(row, v) ? 'true' : undefined}
                      data-testid={i === 0 ? 'projection-pending-cell' : undefined}
                      style={i === 0 ? { ...valueCellStyle(row, v, cell), ...separator } : valueCellStyle(row, v, cell)}
                    >
                      {v === 0 && row.kind !== 'net' && row.kind !== 'balance' && row.kind !== 'minBeforeIncome' && row.kind !== 'cashBeforeIncome' && (!isAccount || isDetail) ? '–' : fmt(v)}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ─── Legend ───────────────────────────────────────────────────────────────────

function ProjectionLegend() {
  const sample: React.CSSProperties = { fontVariantNumeric: 'tabular-nums', marginRight: '6px' }
  const item: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', marginRight: '18px', whiteSpace: 'nowrap' }
  return (
    <div data-testid="projection-legend" style={{ ...mutedStyle, fontSize: '12px', display: 'flex', flexWrap: 'wrap', rowGap: '4px' }}>
      <span style={item}>
        <span style={{ ...sample, color: '#bdc1c6' }}>€100.00</span>
        automatic (history average or subscription amount)
      </span>
      <span style={item}>
        <span style={{ ...sample, color: '#bdc1c6', textDecoration: 'underline dotted', textUnderlineOffset: '3px' }}>€100.00</span>
        manual: set by an agent via MCP (replaces the automatic value)
      </span>
      <span style={item}>
        <span style={{ ...sample, color: '#f9ab00' }}>€100.00</span>
        estimated: amount not confirmed yet (hover for its range)
      </span>
      <span style={item}>
        <span style={{ ...sample, color: '#bdc1c6' }}>–</span>
        zero
      </span>
      <span style={item}>
        <span style={{ ...sample, color: '#f28b82' }}>-€100.00</span>
        negative balance
      </span>
      <span style={item}>
        <span style={{ ...sample, color: '#f28b82' }}>€120.00</span>
        actual over plan
      </span>
      <span style={item}>
        Plan / Actual / Pending: current month as planned, real so far in Firefly, and what is still expected (used for the balance)
      </span>
      <span style={item}>
        <span aria-hidden="true" style={{ ...sample, color: '#9aa0a6' }}>▶</span>
        Balance: expand to see each account&apos;s end-of-month balance (cards included; sum = Balance)
      </span>
      <span style={item}>
        Under each card: its monthly payment and, if it has deferred purchases, the installment part and the installments still pending
      </span>
      <span style={item}>
        Min. before income: lowest total balance of the month before its main income (Balance already includes an end-of-month salary){' '}
        <span aria-hidden="true" style={{ ...sample, color: '#9aa0a6' }}>▶</span>{' '}
        expand to see where the money is at that moment
      </span>
      <span style={item}>
        Cash before income: lowest balance of the accounts that are not credit cards before the month&apos;s main income — does your debit money last until the salary? (card debt counts only when the card is paid)
      </span>
      <span style={item}>hover a cell for dates, items and range</span>
    </div>
  )
}

// ─── Balance breakdown notes (under the table) ────────────────────────────────

type TransferReason = NonNullable<ProjectionResult['accountBalances']>['transfers'][number]['reason']

const REASON_GROUPS: { reason: TransferReason; label: string }[] = [
  { reason: 'cardPayment', label: 'Card payments' },
  { reason: 'allocation', label: 'Allocation' },
  { reason: 'fund', label: 'To fund' },
  { reason: 'cover', label: 'Cover' },
  { reason: 'autoTopUp', label: 'Auto top-up' },
  { reason: 'surplus', label: 'Surplus' },
]

interface RouteRow {
  key: string
  label: string
  /** Transfers of this route per projection month. */
  perMonth: { date: string; amount: number }[][]
}

/** Month-by-month table of the projected transfers: routes grouped by reason, one cell per month. */
function TransfersTable({ result, nameOf }: { result: ProjectionResult; nameOf: (id: string) => string }) {
  const transfers = result.accountBalances!.transfers
  const { code, decimalPlaces } = result.currency
  const fmt = (n: number) => formatCurrency(n, code, decimalPlaces)
  const labels = columnLabels(result.months)
  const groups = REASON_GROUPS.map(({ reason, label }) => {
    const routes = new Map<string, RouteRow>()
    for (const t of transfers) {
      if (t.reason !== reason) continue
      const mi = result.months.indexOf(t.date.slice(0, 7))
      if (mi < 0) continue
      const key = `${t.fromId}>${t.toId}`
      let route = routes.get(key)
      if (!route) {
        route = { key, label: `${nameOf(t.fromId)} → ${nameOf(t.toId)}`, perMonth: result.months.map(() => []) }
        routes.set(key, route)
      }
      route.perMonth[mi].push({ date: t.date, amount: t.amountPrimary })
    }
    return { reason, label, routes: [...routes.values()] }
  }).filter((g) => g.routes.length > 0)

  const headStyle: React.CSSProperties = { padding: '6px 10px', textAlign: 'right', color: '#9aa0a6', fontWeight: 500, whiteSpace: 'nowrap' }
  const stickyBase: React.CSSProperties = {
    position: 'sticky',
    left: 0,
    zIndex: 1,
    backgroundColor: '#1e1e1e',
    padding: '6px 10px',
    textAlign: 'left',
    whiteSpace: 'nowrap',
    minWidth: '170px',
    borderRight: '1px solid #3c4043',
  }

  return (
    <div data-testid="account-transfers" style={{ overflowX: 'auto', border: '1px solid #3c4043', borderRadius: '6px', marginTop: '6px' }}>
      <table style={{ borderCollapse: 'collapse', fontSize: '13px', fontFamily, width: '100%' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #3c4043' }}>
            <th scope="col" style={{ ...stickyBase, color: '#9aa0a6', fontWeight: 500 }}>
              {code}
            </th>
            {labels.map((l, i) => (
              <th key={result.months[i]} scope="col" style={headStyle}>
                {i === 0 ? monthLabel(result.months[0]) : l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.reason}>
              <tr data-testid={`transfers-group-${g.reason}`} style={{ backgroundColor: BALANCE_BG }}>
                <th scope="rowgroup" colSpan={result.months.length + 1} style={{ ...stickyBase, backgroundColor: BALANCE_BG, color: '#e8eaed', fontWeight: 500, borderRight: 'none' }}>
                  {g.label}
                </th>
              </tr>
              {g.routes.map((r) => (
                <tr key={`${g.reason}-${r.key}`} data-testid={`transfers-route-${g.reason}-${r.key}`}>
                  <th scope="row" style={{ ...stickyBase, color: '#bdc1c6', fontWeight: 400, paddingLeft: '26px' }}>
                    {r.label}
                  </th>
                  {r.perMonth.map((items, i) => {
                    const cellStyle: React.CSSProperties = { padding: '6px 10px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: '#bdc1c6' }
                    if (items.length === 0) {
                      return (
                        <td key={result.months[i]} style={{ ...cellStyle, color: '#9aa0a6' }}>
                          –
                        </td>
                      )
                    }
                    const sorted = [...items].sort((x, y) => x.date.localeCompare(y.date))
                    const total = sorted.reduce((sum, t) => sum + t.amount, 0)
                    const multi = sorted.length > 1
                    return (
                      <td
                        key={result.months[i]}
                        data-testid="transfers-cell"
                        title={multi ? sorted.map((t) => `${t.date}: ${fmt(t.amount)}`).join('\n') : undefined}
                        style={multi ? { ...cellStyle, cursor: 'help' } : cellStyle}
                      >
                        {fmt(total)}
                        <span style={{ color: '#9aa0a6', fontSize: '12px' }}>
                          {' · '}
                          {sorted[0].date.slice(8, 10)}
                          {multi ? ` +${sorted.length - 1}` : ''}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function BalanceNotes({ result }: { result: ProjectionResult }) {
  const balances = result.accountBalances
  const [showTransfers, setShowTransfers] = useState(false)
  if (!balances || balances.rows.length === 0) return null

  const names = new Map(balances.rows.map((r) => [r.id, r.name]))
  const nameOf = (id: string) => names.get(id) ?? id
  const mismatched = result.months.filter((_, i) => Math.abs(balances.check[i] ?? 0) >= 0.005)

  const mismatchedMin = result.months.filter((_, i) => Math.abs((balances.checkMinBeforeIncome ?? [])[i] ?? 0) >= 0.005)

  return (
    <>
      {mismatchedMin.length > 0 && (
        <div>
          <WarningChip
            label={`Account breakdown does not match Min. before income in: ${mismatchedMin.map(monthLabel).join(', ')}`}
            testId="account-min-mismatch"
          />
        </div>
      )}
      {mismatched.length > 0 && (
        <div>
          <WarningChip
            label={`Account breakdown does not match the balance in: ${mismatched.map(monthLabel).join(', ')}`}
            testId="account-balances-mismatch"
          />
        </div>
      )}
      {balances.transfers.length > 0 && (
        <div style={{ fontSize: '13px', color: '#e8eaed' }}>
          <button
            type="button"
            aria-expanded={showTransfers}
            onClick={() => setShowTransfers((v) => !v)}
            style={{ ...buttonStyle, border: 'none', padding: '2px 0', color: '#9aa0a6' }}
          >
            {showTransfers ? '▾' : '▸'} Projected transfers
          </button>
          {showTransfers && <TransfersTable result={result} nameOf={nameOf} />}
        </div>
      )}
    </>
  )
}

// ─── Account needs, warnings ───────────────────────────────────────────

function AccountNeedsSection({ result }: { result: ProjectionResult }) {
  const { code, decimalPlaces } = result.currency
  const shown = result.months.slice(0, 2)
  const needs = result.accountNeeds.filter((n) => shown.includes(n.month))
  if (needs.length === 0) return null
  const byMonth = shown
    .map((m) => ({ month: m, items: needs.filter((n) => n.month === m) }))
    .filter((g) => g.items.length > 0)
  return (
    <section aria-label="Account needs" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ ...mutedStyle, fontWeight: 500 }}>Account needs</div>
      {byMonth.map((g) => (
        <div key={g.month} style={{ fontSize: '13px', color: '#e8eaed' }}>
          <div style={{ color: '#9aa0a6', marginBottom: '2px' }}>{monthLabel(g.month)}</div>
          <ul style={{ margin: 0, paddingLeft: '18px' }}>
            {g.items.map((n) => (
              <li key={`${n.accountId}-${n.month}`}>
                {n.accountName} needs {formatCurrency(n.amount, code, decimalPlaces)} before {n.earliestDate}
                {n.earliestDate < result.meta.today && (
                  <span data-testid="account-need-overdue" style={{ color: '#f9ab00', marginLeft: '6px' }}>
                    overdue
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────

/** Notes of the scenario chain (most general first), read-only: they are edited through the MCP. */
function NotesBlock({ notes }: { notes: ScopeNote[] }) {
  if (notes.length === 0) return null
  return (
    <section
      aria-label="Notes"
      data-testid="projection-notes"
      style={{
        ...mutedStyle,
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        borderLeft: '3px solid #8ab4f8',
        backgroundColor: 'rgba(138, 180, 248, 0.08)',
        padding: '6px 10px',
      }}
    >
      <span style={{ color: '#e8eaed', fontWeight: 500 }}>Notes</span>
      {notes.map((n) => (
        <div key={n.scopeId} data-testid="projection-note" style={{ whiteSpace: 'pre-wrap' }}>
          <strong style={{ color: '#e8eaed' }}>{n.scopeName}</strong>: {n.text}
        </div>
      ))}
    </section>
  )
}

function MilestonesList({ result, fmt }: { result: ProjectionResult; fmt: (n: number) => string }) {
  const m = result.milestones as ProjectionResult['milestones'] | undefined
  if (!m) return null
  const last = result.months[result.months.length - 1]
  const red = '#f28b82'
  const items: { key: string; label: string; value: string; color?: string }[] = []
  for (const d of m.debts) {
    items.push({
      key: `debt-${d.id}`,
      label: d.label,
      value: d.beyondHorizon || !d.payoffMonth ? `beyond ${monthLabel(last)}` : monthLabel(d.payoffMonth),
    })
  }
  items.push(
    m.cashPositiveFrom
      ? { key: 'cash', label: 'Cash ≥ 0 from', value: monthLabel(m.cashPositiveFrom) }
      : { key: 'cash', label: 'Cash ≥ 0 from', value: 'not within horizon', color: red },
  )
  items.push({
    key: 'worst',
    label: 'Worst cash before income',
    value: `${fmt(m.worstCash.value)} (${monthLabel(m.worstCash.month)})`,
    color: m.worstCash.value < 0 ? red : undefined,
  })
  items.push({
    key: 'savings',
    label: 'Avg surplus after debts',
    value: m.savings ? `+${fmt(m.savings.monthlyAverage)}/mo (${m.savings.months} mo)` : 'no debt-free months in horizon',
  })
  return (
    <section data-testid="projection-milestones" aria-label="Milestones" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div style={{ ...mutedStyle, fontWeight: 500 }}>Milestones</div>
      <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '460px', fontSize: '13px' }}>
        {items.map((it) => (
          <div
            key={it.key}
            data-testid="projection-milestone"
            style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', padding: '3px 0', borderBottom: '1px solid #2a2a2a' }}
          >
            <span style={{ color: '#9aa0a6' }}>{it.label}</span>
            <span data-testid="projection-milestone-value" style={{ color: it.color ?? '#e8eaed', fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>
              {it.value}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

export function CashflowProjectionCard({ projection, baseUrl, token }: CashflowProjectionCardProps) {
  const breakpoint = useBreakpoint()
  const [expanded, setExpanded] = useState<ReadonlySet<ExpandKey>>(() => new Set(DEFAULT_EXPANDED))
  const [selection, setSelection] = useState<OtherBreakdownSelection | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [panelConfig, setPanelConfig] = useState<{ config: CashflowConfig; updatedAt: number } | null>(null)

  const { status, result, data, configReady, configError } = projection

  async function toggleSettings() {
    if (showSettings) {
      setShowSettings(false)
      return
    }
    // Re-read the stored config so the panel never edits (and saves) a stale copy.
    const fresh = await projection.refetchConfig()
    if (!fresh) return
    setPanelConfig(fresh)
    setShowSettings(true)
  }

  function toggle(key: ExpandKey) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const compact = breakpoint === 'mobile'
  const meta = result?.meta
  const fmt = result ? (n: number) => formatCurrency(n, result.currency.code, result.currency.decimalPlaces) : null
  const rates = meta ? Object.entries(meta.ratesUsed) : []

  return (
    <div style={{ ...panelStyle, padding: compact ? '14px' : '20px' }} data-testid="cashflow-projection-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 500, color: '#e8eaed', fontFamily, flex: '1 1 auto' }}>
          Cash flow projection
        </h2>
        <div style={{ ...mutedStyle, display: 'flex', alignItems: 'center', gap: '6px' }}>
          Horizon (months)
          <Segmented
            label="Horizon presets"
            options={HORIZON_PRESETS}
            value={projection.horizonMonths}
            onChange={projection.setHorizonMonths}
          />
          <HorizonInput value={projection.horizonMonths} onChange={projection.setHorizonMonths} />
        </div>
        <label style={{ ...mutedStyle, display: 'flex', alignItems: 'center', gap: '6px' }}>
          Scenario
          <select
            aria-label="Scenario"
            value={projection.scenario}
            onChange={(e) => projection.setScenario(e.target.value)}
            style={{ ...buttonStyle, backgroundColor: '#1e1e1e' }}
          >
            <option value="base">Base</option>
            {projection.scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <div style={{ ...mutedStyle, display: 'flex', alignItems: 'center', gap: '6px' }}>
          Range
          <Segmented label="Range mode" options={RANGE_MODES} value={projection.rangeMode} onChange={projection.setRangeMode} />
        </div>
        <button
          type="button"
          aria-label="Open projection settings"
          aria-expanded={showSettings}
          disabled={!configReady}
          title={
            configReady
              ? undefined
              : configError
                ? `Settings unavailable: the stored configuration could not be loaded (${configError.message})`
                : 'Settings unavailable until the stored configuration is loaded'
          }
          onClick={() => void toggleSettings()}
          style={{
            background: 'none',
            border: 'none',
            cursor: configReady ? 'pointer' : 'not-allowed',
            opacity: configReady ? 1 : 0.4,
            color: '#9aa0a6',
            padding: 0,
            display: 'flex',
          }}
        >
          <GearIcon />
        </button>
        <button
          type="button"
          disabled={!result}
          onClick={() => result && exportProjectionCSV(result, expanded, projection.scenario)}
          style={{ ...buttonStyle, opacity: result ? 1 : 0.5 }}
        >
          Export CSV
        </button>
      </div>

      {showSettings && panelConfig && (
        <ProjectionSettingsPanel
          key={panelConfig.updatedAt}
          baseUrl={baseUrl}
          token={token}
          config={panelConfig.config}
          accounts={data?.accounts ?? []}
          bills={data?.bills ?? []}
          onSave={projection.saveConfig}
          onClose={() => setShowSettings(false)}
        />
      )}

      {status === 'loading' && <Skeleton />}

      {status === 'error' && (
        <div
          role="alert"
          style={{
            backgroundColor: 'rgba(242, 139, 130, 0.15)',
            border: '1px solid #f28b82',
            borderRadius: '6px',
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            color: '#f28b82',
            fontSize: '14px',
          }}
        >
          <span>Could not load the projection{projection.error?.message ? `: ${projection.error.message}` : ''}</span>
          <button type="button" onClick={projection.retry} style={{ ...buttonStyle, borderColor: '#f28b82', color: '#f28b82' }}>
            Retry
          </button>
        </div>
      )}

      {status === 'ok' && result && meta && fmt && (
        <>
          <div data-testid="projection-meta" style={{ ...mutedStyle, display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
            <span>
              History: {meta.historyRange.from}–{meta.historyRange.to} ({meta.historyMonthsUsed} month
              {meta.historyMonthsUsed === 1 ? '' : 's'})
            </span>
            <span>
              Rates:{' '}
              {rates.length === 0
                ? 'none needed'
                : rates.map(([c, r]) => `${c} ×${r.factor.toPrecision(4)} (${r.date ?? 'override'})`).join(', ')}
            </span>
            <span>Starting balance: {fmt(result.startingBalance)}</span>
          </div>

          {projection.scenarioInfo && (
            <div
              data-testid="projection-scenario"
              style={{
                ...mutedStyle,
                color: '#fdd663',
                borderLeft: '3px solid #fbbc04',
                backgroundColor: 'rgba(251, 188, 4, 0.08)',
                padding: '6px 10px',
              }}
            >
              Scenario: {projection.scenarioInfo.name} · based on {projection.scenarioInfo.basedOn} ·{' '}
              {projection.scenarioInfo.changes} changes
            </div>
          )}

          <NotesBlock notes={result.notes} />

          <MilestonesList result={result} fmt={fmt} />

          <ProjectionTable result={result} expanded={expanded} onToggle={toggle} onSelectCategory={setSelection} />
          <OtherBreakdownDrawer
            selection={selection}
            monthLabel={monthLabel(result.months[0])}
            baseUrl={baseUrl}
            primaryCurrency={result.currency.code}
            primaryDecimals={result.currency.decimalPlaces}
            onClose={() => setSelection(null)}
          />
          <ProjectionLegend />

          {result.incomeReference !== null && result.warnings.some((w) => w.code === 'noIncome') && (
            <div style={mutedStyle}>Reference monthly income from history: {fmt(result.incomeReference)}</div>
          )}

          <BalanceNotes result={result} />
          <AccountNeedsSection result={result} />
          <WarningsSection result={result} fmt={fmt} />
        </>
      )}
    </div>
  )
}
