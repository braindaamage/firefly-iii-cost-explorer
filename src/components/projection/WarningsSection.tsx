import { useState } from 'react'
import type { ActiveReminder, ProjectionResult, Warning } from 'firefly-cashflow-engine'
import { monthLabel } from '../../lib/projection-rows'
import {
  cashShortfallRuns,
  hasUrgentReminder,
  isUrgentReminder,
  reminderWhen,
  warningMessage,
  warningsSummary,
  toCheckWarnings,
  totalBelowZeroRuns,
  transferShortWarnings,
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

/** Phone layout: one grey metadata line (wrapping) and the text below it, full width; never a multi-column grid. */
const compactRowStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  fontSize: '12px',
  padding: '4px 0 4px 16px',
  minWidth: 0,
  overflowWrap: 'anywhere',
}
const compactMetaStyle: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '0 8px', color: GRAY, minWidth: 0 }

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
  compact = false,
}: {
  runs: NegativeRun[]
  testId: string
  fmt: (n: number) => string
  withAccounts: boolean
  months: string[]
  onSelectMonth?: (index: number) => void
  compact?: boolean
}) {
  return (
    <>
      {runs.map((r) => (
        <div
          key={r.from}
          data-testid={testId}
          title={r.messages.join('\n') || undefined}
          {...selectProps(months.indexOf(r.from), onSelectMonth)}
          data-compact={compact ? 'true' : undefined}
          style={{ ...(compact ? { ...compactRowStyle, ...compactMetaStyle, flexDirection: 'row' as const } : rowStyle), cursor: onSelectMonth ? 'pointer' : r.messages.length ? 'help' : 'default' }}
        >
          <span style={{ color: '#e8eaed' }}>{period(r)}</span>
          <span style={{ color: RED, fontVariantNumeric: 'tabular-nums' }}>
            {fmt(r.worst)}
            {r.from !== r.to && <span style={{ color: GRAY }}> (worst {monthLabel(r.worstMonth)})</span>}
          </span>
          {withAccounts && r.accounts.length > 0 && <span style={{ color: GRAY, minWidth: 0 }}>{r.accounts.join(', ')}</span>}
          {!compact && !(withAccounts && r.accounts.length > 0) && <span style={{ color: GRAY }} />}
        </div>
      ))}
    </>
  )
}

/** Scheduled transfers without enough money in the source account: same columns as a shortfall run. */
function TransferShortRows({
  warnings,
  fmt,
  months,
  onSelectMonth,
  compact = false,
}: {
  warnings: Warning[]
  fmt: (n: number) => string
  months: string[]
  onSelectMonth?: (index: number) => void
  compact?: boolean
}) {
  return (
    <>
      {warnings.map((w) => (
        <div
          key={w.message}
          data-testid="projection-warning-transferShort"
          title={[w.code, w.month, w.itemId].filter(Boolean).join(' · ')}
          {...selectProps(w.month ? months.indexOf(w.month) : -1, onSelectMonth)}
          data-compact={compact ? 'true' : undefined}
          style={{ ...(compact ? { ...compactRowStyle, ...compactMetaStyle, flexDirection: 'row' as const } : rowStyle), cursor: onSelectMonth && w.month ? 'pointer' : 'default' }}
        >
          <span style={{ color: '#e8eaed' }}>{w.month ? monthLabel(w.month) : ''}</span>
          <span style={{ color: RED, fontVariantNumeric: 'tabular-nums' }}>{w.amount !== undefined && fmt(-w.amount)}</span>
          <span style={{ color: GRAY, minWidth: 0 }}>{warningMessage(w)}</span>
        </div>
      ))}
    </>
  )
}

function RemindersGroup({ reminders, fmt, compact = false }: { reminders: ActiveReminder[]; fmt: (n: number) => string; compact?: boolean }) {
  const reminderText = (r: ActiveReminder) => (
    <>
      {r.text}
      {r.itemId && (
        <span style={{ color: GRAY }}>
          {' · '}
          {r.itemDescription ?? r.itemId}
          {r.amount !== undefined && ` (${fmt(r.amount)})`}
        </span>
      )}
    </>
  )
  return (
    <div data-testid="projection-warnings-reminders">
      <GroupHeader color={reminders.some((r) => r.overdue) ? RED : AMBER} title="Reminders" />
      {reminders.map((r) =>
        compact ? (
          <div key={`${r.scopeId}/${r.reminderId}/${r.itemId ?? ''}`} data-testid="projection-reminder" data-compact="true" style={compactRowStyle}>
            <div style={compactMetaStyle}>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{r.dueDate}</span>
              <span data-testid="projection-reminder-when" style={{ color: r.overdue ? RED : isUrgentReminder(r) ? AMBER : GRAY }}>
                {reminderWhen(r)}
              </span>
              <span data-testid="projection-reminder-scope">{r.scopeName}</span>
            </div>
            <span style={{ color: '#e8eaed' }}>{reminderText(r)}</span>
          </div>
        ) : (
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
          <span style={{ color: '#e8eaed' }}>{reminderText(r)}</span>
          <span data-testid="projection-reminder-scope" style={{ color: GRAY }}>
            {r.scopeName}
          </span>
        </div>
        ),
      )}
    </div>
  )
}

export function WarningsSection({
  result,
  fmt,
  onSelectMonth,
  startOpen = false,
  hideHeader = false,
  compact = false,
}: {
  result: ProjectionResult
  fmt: (n: number) => string
  /** Mobile: tapping a warning that belongs to a month selects that month (index into `result.months`). */
  onSelectMonth?: (index: number) => void
  /** Mobile: the section sits inside its own fold, so the inner list starts open. */
  startOpen?: boolean
  /** Mobile: the surrounding fold already carries the summary, so there is no inner toggle and the groups are always shown. */
  hideHeader?: boolean
  /** Mobile: every item is stacked (metadata line + text) instead of laid out in columns. */
  compact?: boolean
}) {
  const [openState, setOpen] = useState(startOpen)
  const open = hideHeader || openState
  const cash = cashShortfallRuns(result)
  const total = totalBelowZeroRuns(result)
  const short = transferShortWarnings(result.warnings)
  const check = toCheckWarnings(result.warnings)
  const reminders = result.reminders
  const urgent = hasUrgentReminder(reminders)
  // Urgent reminders are always visible; the rest fold with the other warnings.
  const folded = cash.length + short.length + total.length + check.length + (urgent ? 0 : reminders.length)
  if (folded + (urgent ? reminders.length : 0) === 0) return null

  const summary = warningsSummary(result)

  return (
    <section aria-label="Warnings" style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontFamily }}>
      {urgent && <RemindersGroup reminders={reminders} fmt={fmt} compact={compact} />}
      {folded > 0 && !hideHeader && (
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
          {!urgent && reminders.length > 0 && <RemindersGroup reminders={reminders} fmt={fmt} compact={compact} />}
          {cash.length + short.length > 0 && (
            <div data-testid="projection-warnings-cash">
              <GroupHeader color={RED} title={cash.length > 0 ? 'Cash shortfall (debit money runs out before the salary)' : 'Cash shortfall (not enough money for a scheduled transfer)'} />
              <RunRows runs={cash} testId="projection-warning-cash-run" fmt={fmt} withAccounts months={result.months} onSelectMonth={onSelectMonth} compact={compact} />
              <TransferShortRows warnings={short} fmt={fmt} months={result.months} onSelectMonth={onSelectMonth} compact={compact} />
            </div>
          )}
          {total.length > 0 && (
            <div data-testid="projection-warnings-total">
              <GroupHeader color={AMBER} title="Total balance below zero (cards included)" />
              <RunRows runs={total} testId="projection-warning-total-run" fmt={fmt} withAccounts={false} months={result.months} onSelectMonth={onSelectMonth} compact={compact} />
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
                  data-compact={compact ? 'true' : undefined}
                  style={
                    compact
                      ? { ...compactRowStyle, cursor: onSelectMonth && w.month ? 'pointer' : undefined }
                      : { ...rowStyle, gridTemplateColumns: 'minmax(70px, 110px) 1fr', cursor: onSelectMonth && w.month ? 'pointer' : undefined }
                  }
                >
                  {compact ? (
                    w.month && <span style={compactMetaStyle}>{monthLabel(w.month)}</span>
                  ) : (
                    <span style={{ color: GRAY }}>{w.month ? monthLabel(w.month) : ''}</span>
                  )}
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
