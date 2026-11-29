import { useState } from 'react'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import { monthLabel } from '../../lib/projection-rows'
import { cashShortfallRuns, toCheckWarnings, totalBelowZeroRuns } from '../../lib/projection-warnings'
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

function RunRows({ runs, testId, fmt, withAccounts }: { runs: NegativeRun[]; testId: string; fmt: (n: number) => string; withAccounts: boolean }) {
  return (
    <>
      {runs.map((r) => (
        <div key={r.from} data-testid={testId} title={r.messages.join('\n') || undefined} style={{ ...rowStyle, cursor: r.messages.length ? 'help' : 'default' }}>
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

export function WarningsSection({ result, fmt }: { result: ProjectionResult; fmt: (n: number) => string }) {
  const [open, setOpen] = useState(false)
  const cash = cashShortfallRuns(result)
  const total = totalBelowZeroRuns(result)
  const check = toCheckWarnings(result.warnings)
  if (cash.length + total.length + check.length === 0) return null

  const summary = [
    cash.length > 0 && `${cash.length} cash shortfall${cash.length === 1 ? '' : 's'}`,
    total.length > 0 && `${total.length} below zero`,
    check.length > 0 && `${check.length} to check`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section aria-label="Warnings" style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontFamily }}>
      <button
        type="button"
        data-testid="projection-warnings-toggle"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', color: AMBER, fontSize: '13px', fontWeight: 500, fontFamily }}
      >
        {open ? '▾' : '▸'} Warnings: {summary}
      </button>
      {open && (
        <div data-testid="projection-warnings-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {cash.length > 0 && (
            <div data-testid="projection-warnings-cash">
              <GroupHeader color={RED} title="Cash shortfall (debit money runs out before the salary)" />
              <RunRows runs={cash} testId="projection-warning-cash-run" fmt={fmt} withAccounts />
            </div>
          )}
          {total.length > 0 && (
            <div data-testid="projection-warnings-total">
              <GroupHeader color={AMBER} title="Total balance below zero (cards included)" />
              <RunRows runs={total} testId="projection-warning-total-run" fmt={fmt} withAccounts={false} />
            </div>
          )}
          {check.length > 0 && (
            <div data-testid="projection-warnings-check">
              <GroupHeader color={GRAY} title="To check" />
              {check.map((w) => (
                <div
                  key={w.message}
                  data-testid={`projection-warning-${w.code}`}
                  title={[w.code, w.month, w.itemId].filter(Boolean).join(' · ')}
                  style={{ ...rowStyle, gridTemplateColumns: 'minmax(70px, 110px) 1fr' }}
                >
                  <span style={{ color: GRAY }}>{w.month ? monthLabel(w.month) : ''}</span>
                  <span style={{ color: '#e8eaed' }}>{w.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
