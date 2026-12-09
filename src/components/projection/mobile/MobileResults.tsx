import { useState } from 'react'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import type { UseProjectionResult } from '../../../hooks/useProjection'
import { accountNeedsOf } from '../../../lib/projection-needs'
import type { ExpandKey } from '../../../lib/projection-rows'
import { hasUrgentReminder, warningsCount } from '../../../lib/projection-warnings'
import type { OtherBreakdownSelection } from '../OtherBreakdownDrawer'
import { ProjectionChart } from '../ProjectionChart'
import { AccountNeedsSection, BalanceNotes, NotesBlock, ProjectionLegend } from '../sections'
import { buttonStyle, mutedStyle } from '../shared'
import { WarningsSection } from '../WarningsSection'
import { Fold } from './Fold'
import { FullTableOverlay } from './FullTableOverlay'
import { MilestoneChips } from './MilestoneChips'
import { MonthDetail } from './MonthDetail'
import { MonthStrip } from './MonthStrip'

/**
 * Results of the projection on a phone: milestones, chart, month strip and the list of the selected month;
 * everything else (meta, notes, legend, transfers, needs, warnings) in collapsed folds.
 */
export function MobileResults({
  projection,
  result,
  fmt,
  expanded,
  onToggle,
  onSelectCategory,
  selectedMonth,
  onSelectMonth,
}: {
  projection: UseProjectionResult
  result: ProjectionResult
  fmt: (n: number) => string
  expanded: ReadonlySet<ExpandKey>
  onToggle: (key: ExpandKey) => void
  onSelectCategory: (selection: OtherBreakdownSelection) => void
  selectedMonth: number
  onSelectMonth: (index: number) => void
}) {
  const [showFullTable, setShowFullTable] = useState(false)
  const meta = result.meta
  const rates = Object.entries(meta.ratesUsed)
  const balances = result.accountBalances
  const unmatched = (xs: number[] | undefined) => (xs ?? []).some((x) => Math.abs(x) >= 0.005)
  const hasBalanceNotes = !!balances && balances.rows.length > 0 && (balances.transfers.length > 0 || unmatched(balances.check) || unmatched(balances.checkMinBeforeIncome))
  const needs = accountNeedsOf(result).length
  const warnings = warningsCount(result)

  return (
    <>
      {projection.scenarioInfo && (
        <div
          data-testid="projection-scenario"
          style={{
            ...mutedStyle,
            fontSize: '12px',
            color: '#fdd663',
            borderLeft: '3px solid #fbbc04',
            backgroundColor: 'rgba(251, 188, 4, 0.08)',
            padding: '6px 10px',
          }}
        >
          Scenario: {projection.scenarioInfo.name} · based on {projection.scenarioInfo.basedOn} · {projection.scenarioInfo.changes} changes
        </div>
      )}

      <MilestoneChips result={result} fmt={fmt} />
      <ProjectionChart result={result} selectedMonth={selectedMonth} onSelectMonth={onSelectMonth} height={170} />
      <MonthStrip result={result} selectedMonth={selectedMonth} onSelectMonth={onSelectMonth} />
      <MonthDetail result={result} month={selectedMonth} expanded={expanded} onToggle={onToggle} onSelectCategory={onSelectCategory} fmt={fmt} />
      <button type="button" onClick={() => setShowFullTable(true)} style={{ ...buttonStyle, alignSelf: 'center', borderRadius: '999px', fontSize: '12px' }}>
        View full table ⤢
      </button>
      {showFullTable && (
        <FullTableOverlay
          result={result}
          expanded={expanded}
          onToggle={onToggle}
          onSelectCategory={onSelectCategory}
          selectedMonth={selectedMonth}
          onClose={() => setShowFullTable(false)}
        />
      )}

      <Fold title="History & rates" testId="projection-fold-meta">
        <div data-testid="projection-meta" style={{ ...mutedStyle, fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>
            History: {meta.historyRange.from}–{meta.historyRange.to} ({meta.historyMonthsUsed} month{meta.historyMonthsUsed === 1 ? '' : 's'})
          </span>
          <span>
            Rates: {rates.length === 0 ? 'none needed' : rates.map(([c, r]) => `${c} ×${r.factor.toPrecision(4)} (${r.date ?? 'override'})`).join(', ')}
          </span>
          <span>Starting balance: {fmt(result.startingBalance)}</span>
        </div>
        {result.incomeReference !== null && result.warnings.some((w) => w.code === 'noIncome') && (
          <div style={{ ...mutedStyle, fontSize: '12px' }}>Reference monthly income from history: {fmt(result.incomeReference)}</div>
        )}
      </Fold>
      {result.notes.length > 0 && (
        <Fold title="Notes" count={result.notes.length} testId="projection-fold-notes">
          <NotesBlock notes={result.notes} hideTitle />
        </Fold>
      )}
      <Fold title="Legend" testId="projection-fold-legend">
        <ProjectionLegend />
      </Fold>
      {hasBalanceNotes && (
        <Fold title="Balance notes" testId="projection-fold-balance">
          <BalanceNotes result={result} />
        </Fold>
      )}
      {needs > 0 && (
        <Fold title="Account needs" count={needs} testId="projection-fold-needs">
          <AccountNeedsSection result={result} hideTitle />
        </Fold>
      )}
      {warnings > 0 && (
        <Fold title="Warnings" count={warnings} accent={hasUrgentReminder(result.reminders) ? '#f9ab00' : undefined} testId="projection-fold-warnings">
          <WarningsSection result={result} fmt={fmt} onSelectMonth={onSelectMonth} startOpen />
        </Fold>
      )}
    </>
  )
}
