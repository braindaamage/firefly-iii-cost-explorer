import { useRef, useState } from 'react'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import type { UseProjectionResult } from '../../../hooks/useProjection'
import { accountNeedsOf } from '../../../lib/projection-needs'
import type { ExpandKey } from '../../../lib/projection-rows'
import { hasUrgentReminder, warningsCount, warningsSummary } from '../../../lib/projection-warnings'
import type { OtherBreakdownSelection } from '../OtherBreakdownDrawer'
import { ProjectionChart } from '../ProjectionChart'
import { AccountNeedsSection, BalanceNotes, IncomeReferenceNote, NotesBlock, ProjectionLegend, ProjectionMeta, ScenarioStrip } from '../sections'
import { buttonStyle } from '../shared'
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
  drawerOpen = false,
}: {
  projection: UseProjectionResult
  result: ProjectionResult
  fmt: (n: number) => string
  expanded: ReadonlySet<ExpandKey>
  onToggle: (key: ExpandKey) => void
  onSelectCategory: (selection: OtherBreakdownSelection) => void
  selectedMonth: number
  onSelectMonth: (index: number) => void
  /** A category drawer is open (on top of the full table, if that is open): Escape must close only the drawer. */
  drawerOpen?: boolean
}) {
  const [showFullTable, setShowFullTable] = useState(false)
  const openerRef = useRef<HTMLButtonElement>(null)
  const balances = result.accountBalances
  const unmatched = (xs: number[] | undefined) => (xs ?? []).some((x) => Math.abs(x) >= 0.005)
  const hasBalanceNotes = !!balances && balances.rows.length > 0 && (balances.transfers.length > 0 || unmatched(balances.check) || unmatched(balances.checkMinBeforeIncome))
  const needs = accountNeedsOf(result).length
  const warnings = warningsCount(result)

  return (
    <>
      {projection.scenarioInfo && <ScenarioStrip info={projection.scenarioInfo} compact />}

      <MilestoneChips result={result} fmt={fmt} />
      <ProjectionChart result={result} selectedMonth={selectedMonth} onSelectMonth={onSelectMonth} height={170} />
      <MonthStrip result={result} selectedMonth={selectedMonth} onSelectMonth={onSelectMonth} />
      <MonthDetail result={result} month={selectedMonth} expanded={expanded} onToggle={onToggle} onSelectCategory={onSelectCategory} fmt={fmt} />
      <button ref={openerRef} type="button" onClick={() => setShowFullTable(true)} style={{ ...buttonStyle, alignSelf: 'center', borderRadius: '999px', fontSize: '12px' }}>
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
          escapeSuspended={drawerOpen}
          returnFocusTo={openerRef}
        />
      )}

      <Fold title="History & rates" testId="projection-fold-meta">
        <ProjectionMeta result={result} fmt={fmt} compact />
        <IncomeReferenceNote result={result} fmt={fmt} compact />
      </Fold>
      {result.notes.length > 0 && (
        <Fold title="Notes" count={result.notes.length} testId="projection-fold-notes">
          <NotesBlock notes={result.notes} hideTitle />
        </Fold>
      )}
      <Fold title="Legend" testId="projection-fold-legend">
        <ProjectionLegend compact />
      </Fold>
      {hasBalanceNotes && (
        <Fold title="Balance notes" testId="projection-fold-balance">
          <BalanceNotes result={result} month={selectedMonth} />
        </Fold>
      )}
      {needs > 0 && (
        <Fold title="Account needs" count={needs} testId="projection-fold-needs">
          <AccountNeedsSection result={result} hideTitle />
        </Fold>
      )}
      {warnings > 0 && (
        <Fold title={`Warnings · ${warningsSummary(result, true)}`} accent={hasUrgentReminder(result.reminders) ? '#f9ab00' : undefined} testId="projection-fold-warnings">
          <WarningsSection result={result} fmt={fmt} onSelectMonth={onSelectMonth} hideHeader compact />
        </Fold>
      )}
    </>
  )
}
