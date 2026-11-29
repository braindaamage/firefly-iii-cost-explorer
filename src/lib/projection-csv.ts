import { format } from 'date-fns'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import { downloadCSV, escapeCSV } from './csv-export'
import { buildTableRows, columnLabels } from './projection-rows'
import type { GroupKey } from './projection-rows'

/** One CSV line per visible table row; columns are the projected months. */
export function buildProjectionCSV(result: ProjectionResult, expanded: ReadonlySet<GroupKey>): string {
  const header = ['Item', ...columnLabels(result.months)].map(escapeCSV).join(',')
  const lines = buildTableRows(result, expanded).map((row) =>
    [escapeCSV(row.kind === 'child' ? `  ${row.label}` : row.label), ...row.values.map((v) => v.toFixed(2))].join(','),
  )
  return [header, ...lines].join('\r\n')
}

export function exportProjectionCSV(result: ProjectionResult, expanded: ReadonlySet<GroupKey>): void {
  const date = format(new Date(), 'yyyy-MM-dd')
  downloadCSV(buildProjectionCSV(result, expanded), `cost-explorer-cashflow-projection-${date}.csv`)
}
