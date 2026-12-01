import { format } from 'date-fns'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import { downloadCSV, escapeCSV } from './csv-export'
import { buildTableRows, columnLabels, monthShort } from './projection-rows'
import type { ExpandKey } from './projection-rows'

/** One CSV line per visible table row; columns are plan, actual and pending of the current month, then the next months. */
export function buildProjectionCSV(result: ProjectionResult, expanded: ReadonlySet<ExpandKey>): string {
  const mon = monthShort(result.months[0])
  const header = ['Item', `${mon} plan`, `${mon} actual`, ...columnLabels(result.months)].map(escapeCSV).join(',')
  const lines = buildTableRows(result, expanded).map((row) =>
    [
      escapeCSV(row.kind === 'cardDetail' || row.kind === 'otherCategory' || row.kind === 'budgetMember' ? `    ${row.label}` : row.kind === 'child' || row.kind === 'account' ? `  ${row.label}` : row.label),
      row.plan === undefined ? '' : row.plan.toFixed(2),
      row.actual === undefined ? '' : row.actual.toFixed(2),
      ...(row.kind === 'otherCategory' ? result.months.map(() => '') : row.values.map((v) => v.toFixed(2))),
    ].join(','),
  )
  return [header, ...lines].join('\r\n')
}

export function exportProjectionCSV(result: ProjectionResult, expanded: ReadonlySet<ExpandKey>, scenario = 'base'): void {
  const date = format(new Date(), 'yyyy-MM-dd')
  const tag = scenario === 'base' ? '' : `-${scenario}`
  downloadCSV(buildProjectionCSV(result, expanded), `cost-explorer-cashflow-projection${tag}-${date}.csv`)
}
