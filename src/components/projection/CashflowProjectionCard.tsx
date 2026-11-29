import { useMemo, useState } from 'react'
import type { Cell, CashflowConfig, ProjectionResult, RangeMode } from 'firefly-cashflow-engine'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import type { UseProjectionResult } from '../../hooks/useProjection'
import { formatCurrency } from '../../lib/format-currency'
import { exportProjectionCSV } from '../../lib/projection-csv'
import { buildTableRows, columnLabels, DEFAULT_EXPANDED, monthLabel } from '../../lib/projection-rows'
import type { GroupKey, TableRow } from '../../lib/projection-rows'
import { WarningChip } from '../ui/WarningChip'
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

function valueCellStyle(row: TableRow, value: number, cell: Cell | null | undefined): React.CSSProperties {
  const style: React.CSSProperties = {
    padding: '6px 10px',
    textAlign: 'right',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    color: row.kind === 'child' ? '#bdc1c6' : '#e8eaed',
    fontWeight: row.kind === 'child' ? 400 : 500,
  }
  if (row.kind === 'balance' && value < 0) style.color = '#f28b82'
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
  if (value === undefined) return <td data-testid={`projection-${testId}-cell`} />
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

function ProjectionTable({
  result,
  expanded,
  onToggle,
}: {
  result: ProjectionResult
  expanded: ReadonlySet<GroupKey>
  onToggle: (key: GroupKey) => void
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
            const isGroup = row.kind === 'group'
            const open = isGroup && expanded.has(row.groupKey!)
            return (
              <tr
                key={row.key}
                data-testid={`projection-row-${row.key}`}
                style={{
                  borderTop: row.kind === 'outflow' ? '1px solid #3c4043' : undefined,
                  backgroundColor: row.kind === 'balance' ? '#252525' : undefined,
                }}
              >
                <th
                  scope="row"
                  style={{
                    ...stickyBase,
                    backgroundColor: row.kind === 'balance' ? '#252525' : '#1e1e1e',
                    color: row.kind === 'child' ? '#bdc1c6' : '#e8eaed',
                    fontWeight: row.kind === 'child' ? 400 : 500,
                    paddingLeft: row.kind === 'child' ? '26px' : '10px',
                  }}
                >
                  {isGroup ? (
                    <button
                      type="button"
                      onClick={() => onToggle(row.groupKey!)}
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
                  ) : (
                    row.label
                  )}
                </th>
                <PlanActualCell testId="plan" row={row} value={row.plan} fmt={fmt} />
                <PlanActualCell testId="actual" row={row} value={row.actual} fmt={fmt} overPlan />
                {row.values.map((v, i) => {
                  const cell = row.cells?.[i]
                  return (
                    <td
                      key={result.months[i]}
                      title={cellTitle(cell, fmt)}
                      data-manual={cell?.manual ? 'true' : undefined}
                      data-estimated={cell?.estimated ? 'true' : undefined}
                      data-range={cell?.range ? 'true' : undefined}
                      data-negative={row.kind === 'balance' && v < 0 ? 'true' : undefined}
                      data-testid={i === 0 ? 'projection-pending-cell' : undefined}
                      style={i === 0 ? { ...valueCellStyle(row, v, cell), ...separator } : valueCellStyle(row, v, cell)}
                    >
                      {v === 0 && row.kind !== 'net' && row.kind !== 'balance' ? '–' : fmt(v)}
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
      <span style={item}>hover a cell for dates, items and range</span>
    </div>
  )
}

// ─── Debts, account needs, warnings ───────────────────────────────────────────

// ─── Balance by account ───────────────────────────────────────────────────────

const REASON_LABELS = { cardPayment: 'card payment', autoTopUp: 'auto top-up' } as const
const NEGATIVE_COLOR = '#f28b82'

function AccountBalancesSection({ result }: { result: ProjectionResult }) {
  const balances = result.accountBalances
  const [showTransfers, setShowTransfers] = useState(false)
  if (!balances || balances.rows.length === 0) return null

  const { code, decimalPlaces } = result.currency
  const primary = (n: number) => formatCurrency(n, code, decimalPlaces)
  const names = new Map(balances.rows.map((r) => [r.id, r.name]))
  const nameOf = (id: string) => names.get(id) ?? id

  const headStyle: React.CSSProperties = { padding: '6px 10px', textAlign: 'right', color: '#9aa0a6', fontWeight: 500, whiteSpace: 'nowrap' }
  const nameStyle: React.CSSProperties = {
    position: 'sticky',
    left: 0,
    zIndex: 1,
    backgroundColor: '#1e1e1e',
    padding: '6px 10px',
    textAlign: 'left',
    whiteSpace: 'nowrap',
    minWidth: '150px',
    borderRight: '1px solid #3c4043',
  }
  const cellStyle: React.CSSProperties = { padding: '6px 10px', textAlign: 'right', whiteSpace: 'nowrap', verticalAlign: 'top' }

  const amountCell = (amount: number, amountPrimary: number, currency: string, kind: string) => {
    const color = amount < 0 && kind !== 'card' ? NEGATIVE_COLOR : '#e8eaed'
    return (
      <>
        <div data-testid="balance-amount" style={{ color }}>
          {formatCurrency(amount, currency, currency === code ? decimalPlaces : 2)}
        </div>
        {currency !== code && (
          <div data-testid="balance-primary" style={{ color: '#9aa0a6', fontSize: '11px' }}>
            {primary(amountPrimary)}
          </div>
        )}
      </>
    )
  }

  const totals = result.months.map((_, i) => balances.rows.reduce((sum, r) => sum + r.endOfMonthPrimary[i], 0))
  const startTotal = balances.rows.reduce((sum, r) => sum + r.startPrimary, 0)
  const mismatched = result.months.filter((_, i) => Math.abs(balances.check[i] ?? 0) >= 0.005)

  return (
    <section aria-label="Balance by account" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ ...mutedStyle, fontWeight: 500 }}>Balance by account (end of month)</div>
      <div data-testid="account-balances-scroll" style={{ overflowX: 'auto', border: '1px solid #3c4043', borderRadius: '6px' }}>
        <table style={{ borderCollapse: 'collapse', fontSize: '13px', fontFamily, width: '100%' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #3c4043' }}>
              <th scope="col" style={{ ...nameStyle, color: '#9aa0a6', fontWeight: 500 }}>
                Account
              </th>
              <th scope="col" style={headStyle}>
                Today
              </th>
              {result.months.map((m) => (
                <th key={m} scope="col" data-testid="account-balances-column" style={headStyle}>
                  {monthLabel(m)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {balances.rows.map((r) => (
              <tr key={r.id} data-testid={`account-balance-${r.id}`} style={{ borderBottom: '1px solid #2a2a2a' }}>
                <th scope="row" style={{ ...nameStyle, color: '#e8eaed', fontWeight: 400 }}>
                  {r.name}
                  {r.kind === 'card' && (
                    <span
                      data-testid="account-card-tag"
                      style={{ marginLeft: '6px', padding: '0 6px', border: '1px solid #3c4043', borderRadius: '8px', color: '#9aa0a6', fontSize: '11px' }}
                    >
                      card
                    </span>
                  )}
                </th>
                <td style={cellStyle}>{amountCell(r.start, r.startPrimary, r.currency, r.kind)}</td>
                {result.months.map((m, i) => (
                  <td key={m} style={cellStyle}>
                    {amountCell(r.endOfMonth[i], r.endOfMonthPrimary[i], r.currency, r.kind)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr data-testid="account-balances-total" style={{ borderTop: '1px solid #3c4043', fontWeight: 500 }}>
              <th scope="row" style={{ ...nameStyle, color: '#e8eaed', fontWeight: 500 }}>
                Total
              </th>
              <td style={{ ...cellStyle, color: '#e8eaed' }}>{primary(startTotal)}</td>
              {totals.map((t, i) => (
                <td key={result.months[i]} style={{ ...cellStyle, color: '#e8eaed' }}>
                  {primary(t)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {mismatched.length === 0 ? (
        <div data-testid="account-balances-match" style={{ ...mutedStyle, fontSize: '12px' }}>
          Matches the projected balance
        </div>
      ) : (
        <div>
          <WarningChip
            label={`Does not match the projected balance in ${mismatched.map(monthLabel).join(', ')}`}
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
            {showTransfers ? '▾' : '▸'} Projected transfers ({balances.transfers.length})
          </button>
          {showTransfers && (
            <ul data-testid="account-transfers" style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
              {balances.transfers.map((t, i) => (
                <li key={`${t.date}-${t.fromId}-${t.toId}-${i}`}>
                  {t.date} · {nameOf(t.fromId)} → {nameOf(t.toId)} · {primary(t.amountPrimary)}{' '}
                  <span style={{ color: '#9aa0a6' }}>({REASON_LABELS[t.reason]})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

function DebtsSection({ result }: { result: ProjectionResult }) {
  if (result.debts.length === 0) return null
  const { code, decimalPlaces } = result.currency
  return (
    <section aria-label="Debts" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ ...mutedStyle, fontWeight: 500 }}>Debts</div>
      {result.debts.map((d) => {
        const last = d.remaining.length > 0 ? d.remaining[d.remaining.length - 1] : d.startRemaining
        const paid = d.startRemaining > 0 ? Math.min(100, Math.max(0, (1 - last / d.startRemaining) * 100)) : 100
        return (
          <div
            key={d.id}
            data-testid={`debt-${d.id}`}
            style={{ backgroundColor: '#121212', border: '1px solid #3c4043', borderRadius: '6px', padding: '10px 14px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', color: '#e8eaed', fontSize: '13px' }}>
              <span style={{ fontWeight: 500 }}>{d.label}</span>
              <span>Outstanding today: {formatCurrency(d.startRemaining, code, decimalPlaces)}</span>
              <span style={{ color: d.payoffMonth ? '#81c995' : '#9aa0a6' }}>
                {d.payoffMonth ? `Paid off: ${monthLabel(d.payoffMonth)}` : 'Beyond horizon'}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={`${d.label} paid within horizon`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(paid)}
              style={{ marginTop: '8px', height: '4px', borderRadius: '2px', backgroundColor: '#3c4043' }}
            >
              <div style={{ width: `${paid}%`, height: '100%', borderRadius: '2px', backgroundColor: '#81c995' }} />
            </div>
          </div>
        )
      })}
    </section>
  )
}

function AccountNeedsSection({ result }: { result: ProjectionResult }) {
  const { code, decimalPlaces } = result.currency
  const needs = result.accountNeeds.filter((n) => result.months.includes(n.month))
  if (needs.length === 0) return null
  const byMonth = result.months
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

function WarningsSection({ result }: { result: ProjectionResult }) {
  if (result.warnings.length === 0) return null
  return (
    <section aria-label="Warnings" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
      {result.warnings.map((w, i) => (
        <WarningChip
          key={`${w.code}-${w.itemId ?? ''}-${w.month ?? ''}-${i}`}
          label={w.message}
          title={[w.code, w.month, w.itemId].filter(Boolean).join(' · ')}
          testId={`projection-warning-${w.code}`}
        />
      ))}
    </section>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────

export function CashflowProjectionCard({ projection, baseUrl, token }: CashflowProjectionCardProps) {
  const breakpoint = useBreakpoint()
  const [expanded, setExpanded] = useState<ReadonlySet<GroupKey>>(() => new Set(DEFAULT_EXPANDED))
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

  function toggle(key: GroupKey) {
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
          onClick={() => result && exportProjectionCSV(result, expanded)}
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

          <ProjectionTable result={result} expanded={expanded} onToggle={toggle} />
          <ProjectionLegend />

          {result.incomeReference !== null && result.warnings.some((w) => w.code === 'noIncome') && (
            <div style={mutedStyle}>Reference monthly income from history: {fmt(result.incomeReference)}</div>
          )}

          <AccountBalancesSection result={result} />
          <DebtsSection result={result} />
          <AccountNeedsSection result={result} />
          <WarningsSection result={result} />
        </>
      )}
    </div>
  )
}
