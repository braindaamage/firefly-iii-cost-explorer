import { Fragment, useState } from 'react'
import type { ProjectionResult, ScopeNote } from 'firefly-cashflow-engine'
import type { ScenarioInfo } from '../../hooks/useProjection'
import { formatCurrency } from '../../lib/format-currency'
import { milestoneItems } from '../../lib/projection-milestones'
import { accountNeedsOf } from '../../lib/projection-needs'
import { columnLabels, monthLabel } from '../../lib/projection-rows'
import { WarningChip } from '../ui/WarningChip'
import { BALANCE_BG, buttonStyle, fontFamily, mutedStyle } from './shared'

// ─── Legend ───────────────────────────────────────────────────────────────────

export function ProjectionLegend({ compact = false }: { compact?: boolean }) {
  const sample: React.CSSProperties = { fontVariantNumeric: 'tabular-nums', marginRight: '6px' }
  // Phone: one item per line and the text wraps inside the card (a nowrap line widens the whole page).
  const item: React.CSSProperties = compact
    ? { display: 'block', minWidth: 0, overflowWrap: 'anywhere' }
    : { display: 'inline-flex', alignItems: 'center', marginRight: '18px', whiteSpace: 'nowrap' }
  return (
    <div
      data-testid="projection-legend"
      data-compact={compact ? 'true' : undefined}
      style={{ ...mutedStyle, fontSize: '12px', display: 'flex', flexWrap: 'wrap', rowGap: '4px', ...(compact ? { flexDirection: 'column', flexWrap: 'nowrap', minWidth: 0 } : {}) }}
    >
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
  { reason: 'scheduled', label: 'Scheduled' },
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

type TransferGroup = { reason: TransferReason; label: string; routes: RouteRow[] }

/** Phone version: the transfers of ONE month as stacked groups, «From → To» with the amount on the right and the day(s) below. No horizontal scroll. */
function TransfersList({ result, groups, month, fmt }: { result: ProjectionResult; groups: TransferGroup[]; month: number; fmt: (n: number) => string }) {
  const shown = groups
    .map((g) => ({
      ...g,
      routes: g.routes
        .map((r) => ({ ...r, items: [...(r.perMonth[month] ?? [])].sort((x, y) => x.date.localeCompare(y.date)) }))
        .filter((r) => r.items.some((t) => t.amount !== 0)),
    }))
    .filter((g) => g.routes.length > 0)
  const label = monthLabel(result.months[month])
  return (
    <div data-testid="account-transfers" data-compact="true" style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px', minWidth: 0 }}>
      {shown.length === 0 && <div style={{ color: '#9aa0a6' }}>No transfers in {label}</div>}
      {shown.map((g) => (
        <div key={g.reason} data-testid={`transfers-group-${g.reason}`} style={{ minWidth: 0 }}>
          <div style={{ color: '#e8eaed', fontWeight: 500, backgroundColor: BALANCE_BG, padding: '4px 8px', borderRadius: '4px', overflowWrap: 'anywhere' }}>{g.label}</div>
          {g.routes.map((r) => {
            const total = r.items.reduce((sum, t) => sum + t.amount, 0)
            return (
              <div
                key={r.key}
                data-testid={`transfers-route-${g.reason}-${r.key}`}
                style={{ padding: '6px 8px', borderBottom: '1px solid #2a2b2e', minWidth: 0 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', minWidth: 0 }}>
                  <span style={{ color: '#bdc1c6', minWidth: 0, flex: '1 1 0', overflowWrap: 'anywhere' }}>{r.label}</span>
                  <span data-testid="transfers-cell" style={{ color: '#bdc1c6', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                    {fmt(total)}
                  </span>
                </div>
                <div style={{ color: '#9aa0a6', fontSize: '12px', overflowWrap: 'anywhere' }}>{r.items.map((t) => t.date).join(' · ')}</div>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Month-by-month table of the projected transfers: routes grouped by reason, one cell per month. */
function TransfersTable({ result, nameOf, month }: { result: ProjectionResult; nameOf: (id: string) => string; month?: number }) {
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

  if (month !== undefined) return <TransfersList result={result} groups={groups} month={month} fmt={fmt} />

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

export function BalanceNotes({ result, month }: { result: ProjectionResult; /** Phone: show only the transfers of this month (index into `result.months`), as a list instead of the table. */ month?: number }) {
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
          {showTransfers && <TransfersTable result={result} nameOf={nameOf} month={month} />}
        </div>
      )}
    </>
  )
}

// ─── Account needs, warnings ───────────────────────────────────────────

export function AccountNeedsSection({ result, hideTitle = false }: { result: ProjectionResult; hideTitle?: boolean }) {
  const { code, decimalPlaces } = result.currency
  const shown = result.months.slice(0, 2)
  const needs = accountNeedsOf(result)
  if (needs.length === 0) return null
  const byMonth = shown
    .map((m) => ({ month: m, items: needs.filter((n) => n.month === m) }))
    .filter((g) => g.items.length > 0)
  return (
    <section aria-label="Account needs" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {!hideTitle && <div style={{ ...mutedStyle, fontWeight: 500 }}>Account needs</div>}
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


/** Notes of the scenario chain (most general first), read-only: they are edited through the MCP. */
export function NotesBlock({ notes, hideTitle = false }: { notes: ScopeNote[]; hideTitle?: boolean }) {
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
      {!hideTitle && <span style={{ color: '#e8eaed', fontWeight: 500 }}>Notes</span>}
      {notes.map((n) => (
        <div key={n.scopeId} data-testid="projection-note" style={{ whiteSpace: 'pre-wrap' }}>
          <strong style={{ color: '#e8eaed' }}>{n.scopeName}</strong>: {n.text}
        </div>
      ))}
    </section>
  )
}

export function MilestonesList({ result, fmt }: { result: ProjectionResult; fmt: (n: number) => string }) {
  const items = milestoneItems(result, fmt)
  if (!items) return null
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


/** History range, FX rates and starting balance; one row on desktop, a short column on mobile (inside a fold). */
export function ProjectionMeta({ result, fmt, compact = false }: { result: ProjectionResult; fmt: (n: number) => string; compact?: boolean }) {
  const meta = result.meta
  const rates = Object.entries(meta.ratesUsed)
  return (
    <div
      data-testid="projection-meta"
      style={{
        ...mutedStyle,
        display: 'flex',
        ...(compact ? { flexDirection: 'column', fontSize: '12px', gap: '4px' } : { flexWrap: 'wrap', gap: '4px 16px' }),
      }}
    >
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
  )
}

/** Banner of the scenario being projected (name, base and number of changes). */
export function ScenarioStrip({ info, compact = false }: { info: ScenarioInfo; compact?: boolean }) {
  return (
    <div
      data-testid="projection-scenario"
      style={{
        ...mutedStyle,
        ...(compact ? { fontSize: '12px' } : {}),
        color: '#fdd663',
        borderLeft: '3px solid #fbbc04',
        backgroundColor: 'rgba(251, 188, 4, 0.08)',
        padding: '6px 10px',
      }}
    >
      Scenario: {info.name} · based on {info.basedOn} · {info.changes} changes
    </div>
  )
}

/** Reference income from history, only when the projection found no income. */
export function IncomeReferenceNote({ result, fmt, compact = false }: { result: ProjectionResult; fmt: (n: number) => string; compact?: boolean }) {
  if (result.incomeReference === null || !result.warnings.some((w) => w.code === 'noIncome')) return null
  return <div style={compact ? { ...mutedStyle, fontSize: '12px' } : mutedStyle}>Reference monthly income from history: {fmt(result.incomeReference)}</div>
}
