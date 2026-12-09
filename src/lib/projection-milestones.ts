import type { ProjectionResult } from 'firefly-cashflow-engine'
import { monthLabel } from './projection-rows'

export interface MilestoneItem {
  key: string
  label: string
  value: string
  color?: string
}

const RED = '#f28b82'

/** Milestones of the projection as label/value pairs; `null` when the engine result carries none. */
export function milestoneItems(result: ProjectionResult, fmt: (n: number) => string): MilestoneItem[] | null {
  const m = result.milestones as ProjectionResult['milestones'] | undefined
  if (!m) return null
  const last = result.months[result.months.length - 1]
  const items: MilestoneItem[] = []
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
      : { key: 'cash', label: 'Cash ≥ 0 from', value: 'not within horizon', color: RED },
  )
  items.push({
    key: 'worst',
    label: 'Worst cash before income',
    value: `${fmt(m.worstCash.value)} (${monthLabel(m.worstCash.month)})`,
    color: m.worstCash.value < 0 ? RED : undefined,
  })
  items.push({
    key: 'savings',
    label: 'Avg surplus after debts',
    value: m.savings ? `+${fmt(m.savings.monthlyAverage)}/mo (${m.savings.months} mo)` : 'no debt-free months in horizon',
  })
  return items
}
