import type { ProjectionResult } from 'firefly-cashflow-engine'

/** Account needs of the first two months, the only ones the card shows. */
export function accountNeedsOf(result: ProjectionResult): ProjectionResult['accountNeeds'] {
  const shown = result.months.slice(0, 2)
  return result.accountNeeds.filter((n) => shown.includes(n.month))
}
