import { useState } from 'react'
import type { ActiveReminder, ProjectionResult } from 'firefly-cashflow-engine'
import { monthLabel } from '../../lib/projection-rows'
import {
  cashShortfallRuns,
  hasUrgentReminder,
  isUrgentReminder,
  reminderWhen,
  warningMessage,
  toCheckWarnings,
  totalBelowZeroRuns,
} from '../../lib/projection-warnings'
import type { NegativeRun } from '../../lib/projection-warnings'

const fontFamily = "'Roboto', sans-serif"
const RED = '#f28b82'
const AMBER = '#f9ab00'
const GRAY = '#9aa0a6'

function period(r: NegativeRun): string {
  return r.from === r.to ? monthLabel(r.from) : `${monthLabel(r.from)} → ${monthLabel(r.to)}`
}

function GroupHeader({ color, title }: { color: string; title: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e8eaed', fontSize: '13px', fontWeight: 500 }}>
      <span aria-hidden style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: color, flexShrink: 0 }} />
      {title}
    </div>
  )
}

const rowStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(110px, 160px) minmax(120px, 220px) 1fr',
  gap: '12px',
  fontSize: '12px',
  padding: '2px 0 2px 16px',
  alignItems: 'baseline',
}

/** Props that make a row select its month when tapped (mobile); none when it has no month or no handler. */
function selectProps(index: number, onSelectMonth: ((i: number) => void) | undefined): React.HTMLAttributes<HTMLElement> {
  if (!onSelectMonth || index < 0) return {}
  return {
    role: 'button',
    tabIndex: 0,
    onClick: () => onSelectMonth(index),
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onSelectMonth(index)
      }
    },
  }
}

function RunRows({
  runs,
  testId,
  fmt,
  withAccounts,
  months,
  onSelectMonth,
}: {
  runs: NegativeRun[]
  testId: string
  fmt: (n: number) => string
  withAccounts: boolean
  months: string[]
  onSelectMonth?: (index: number) => void
}) {
  return (
    <>
      {runs.map((r) => (
        <div
          key={r.from}
          data-testid={testId}
          title={r.messages.join('\n') || undefined}
          {...selectProps(months.indexOf(r.from), onSelectMonth)}
          style={{ ...rowStyle, cursor: onSelectMonth ? 'pointer' : r.messages.length ? 'help' : 'default' }}
        >
          <span style={{ color: '#e8eaed' }}>{period(r)}</span>
          <span style={{ color: RED, fontVariantNumeric: 'tabular-nums' }}>
            {fmt(r.worst)}
            {r.from !== r.to && <span style={{ color: GRAY }}> (worst {monthLabel(r.worstMonth)})</span>}
          </span>
          <span style={{ color: GRAY }}>{withAccounts ? r.accounts.join(', ') : ''}</span>
        </div>
      ))}
    </>
  )
}

function RemindersGroup({ reminders, fmt }: { reminders: ActiveReminder[]; fmt: (n: number) => string }) {
  return (
    <div data-testid="projection-warnings-reminders">
      <GroupHeader color={reminders.some((r) => r.overdue) ? RED : AMBER} title="Reminders" />
      {reminders.map((r) => (
        <div
          key={`${r.scopeId}/${r.reminderId}/${r.itemId ?? ''}`}
          data-testid="projection-reminder"
          style={{ ...rowStyle, gridTemplateColumns: 'minmax(80px, 100px) minmax(90px, 120px) 1fr auto' }}
        >
          <span style={{ color: '#e8eaed', fontVariantNumeric: 'tabular-nums' }}>{r.dueDate}</span>
          <span
            data-testid="projection-reminder-when"
            style={{ color: r.overdue ? RED : isUrgentReminder(r) ? AMBER : GRAY }}
          >
            {reminderWhen(r)}
          </span>
          <span style={{ color: '#e8eaed' }}>
            {r.text}
            {r.itemId && (
              <span style={{ color: GRAY }}>
                {' · '}
                {r.itemDescription ?? r.itemId}
                {r.amount !== undefined && ` (${fmt(r.amount)})`}
              </span>
            )}
          </span>
          <span data-testid="projection-reminder-scope" style={{ color: GRAY }}>
            {r.scopeName}
          </span>
        </div>
      ))}
    </div>
  )
}

export function WarningsSection({
  result,
  fmt,
  onSelectMonth,
  startOpen = false,
}: {
  result: ProjectionResult
  fmt: (n: number) => string
  /** Mobile: tapping a warning that belongs to a month selects that month (index into `result.months`). */
  onSelectMonth?: (index: number) => void
  /** Mobile: the section sits inside its own fold, so the inner list starts open. */
  startOpen?: boolean
}) {
  const [open, setOpen] = useState(startOpen)
  const cash = cashShortfallRuns(result)
  const total = totalBelowZeroRuns(result)
  const check = toCheckWarnings(result.warnings)
  const reminders = result.reminders
  const urgent = hasUrgentReminder(reminders)
  // Urgent reminders are always visible; the rest fold with the other warnings.
  const folded = cash.length + total.length + check.length + (urgent ? 0 : reminders.length)
  if (folded + (urgent ? reminders.length : 0) === 0) return null

  const summary = [
    !urgent && reminders.length > 0 && `${reminders.length} reminder${reminders.length === 1 ? '' : 's'}`,
    cash.length > 0 && `${cash.length} cash shortfall${cash.length === 1 ? '' : 's'}`,
    total.length > 0 && `${total.length} below zero`,
    check.length > 0 && `${check.length} to check`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section aria-label="Warnings" style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontFamily }}>
      {urgent && <RemindersGroup reminders={reminders} fmt={fmt} />}
      {folded > 0 && (
        <button
          type="button"
          data-testid="projection-warnings-toggle"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', color: AMBER, fontSize: '13px', fontWeight: 500, fontFamily }}
        >
          {open ? '▾' : '▸'} Warnings: {summary}
        </button>
      )}
      {open && folded > 0 && (
        <div data-testid="projection-warnings-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {!urgent && reminders.length > 0 && <RemindersGroup reminders={reminders} fmt={fmt} />}
          {cash.length > 0 && (
            <div data-testid="projection-warnings-cash">
              <GroupHeader color={RED} title="Cash shortfall (debit money runs out before the salary)" />
              <RunRows runs={cash} testId="projection-warning-cash-run" fmt={fmt} withAccounts months={result.months} onSelectMonth={onSelectMonth} />
            </div>
          )}
          {total.length > 0 && (
            <div data-testid="projection-warnings-total">
              <GroupHeader color={AMBER} title="Total balance below zero (cards included)" />
              <RunRows runs={total} testId="projection-warning-total-run" fmt={fmt} withAccounts={false} months={result.months} onSelectMonth={onSelectMonth} />
            </div>
          )}
          {check.length > 0 && (
            <div data-testid="projection-warnings-check">
              <GroupHeader color={GRAY} title="To check" />
              {check.map((w) => (
                <div
                  key={warningMessage(w)}
                  data-testid={`projection-warning-${w.code}`}
                  title={[w.code, w.month, w.itemId].filter(Boolean).join(' · ')}
                  {...selectProps(w.month ? result.months.indexOf(w.month) : -1, onSelectMonth)}
                  style={{ ...rowStyle, gridTemplateColumns: 'minmax(70px, 110px) 1fr', cursor: onSelectMonth && w.month ? 'pointer' : undefined }}
                >
                  <span style={{ color: GRAY }}>{w.month ? monthLabel(w.month) : ''}</span>
                  <span style={{ color: '#e8eaed' }}>{warningMessage(w)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
