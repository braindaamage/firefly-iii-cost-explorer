import { useEffect, useMemo, useRef } from 'react'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import { formatCurrency } from '../../lib/format-currency'
import { buildTableRows, columnLabels, monthLabel } from '../../lib/projection-rows'
import type { ExpandKey, TableRow } from '../../lib/projection-rows'
import {
  ACCOUNT_BG,
  BALANCE_BG,
  accountLabelTitle,
  SELECTED_BG,
  SELECTED_BORDER,
  fontFamily,
  isDetailKind,
  isOutflowRow,
  isNegativeBalance,
  rowCellText,
  rowCellTitle,
  valueCellStyle,
} from './shared'
import type { OtherBreakdownSelection } from './OtherBreakdownDrawer'
import { centerInScroller } from './scroll'

/** Label of a budget group row: a discreet «presupuesto» tag and, when it has rollover, a small note (already in the plan). */
export function BudgetTag({ budget, fmt }: { budget: NonNullable<TableRow['budget']>; fmt: (n: number) => string }) {
  return (
    <>
      <span
        data-testid="budget-group-tag"
        style={{ marginLeft: '6px', padding: '0 6px', border: '1px solid #3c4043', borderRadius: '8px', color: '#9aa0a6', fontSize: '11px' }}
      >
        presupuesto
      </span>
      {budget.rollover ? (
        <span data-testid="budget-group-rollover" title={`Incluye ${fmt(budget.rollover)} de rollover`} style={{ marginLeft: '6px', color: '#9aa0a6', fontSize: '11px' }}>
          incluye {fmt(budget.rollover)} de rollover
        </span>
      ) : null}
    </>
  )
}


/** Plan or Actual cell of the current month; Actual turns red when an outflow row exceeds its plan. */
function PlanActualCell({
  testId,
  row,
  value,
  fmt,
  overPlan = false,
  selected = false,
}: {
  testId: 'plan' | 'actual'
  row: TableRow
  value: number | undefined
  fmt: (n: number) => string
  overPlan?: boolean
  selected?: boolean
}) {
  if (value === undefined) {
    // A member category of a budget group has no plan of its own (it is in the group row): not applicable.
    return (
      <td
        data-testid={`projection-${testId}-cell`}
        data-selected={selected ? 'true' : undefined}
        style={{ ...(row.kind === 'budgetMember' ? valueCellStyle(row, 0, null) : {}), ...(selected ? { backgroundColor: SELECTED_BG } : {}) }}
      >
        {row.kind === 'budgetMember' ? '—' : null}
      </td>
    )
  }
  const over = overPlan && isOutflowRow(row) && row.plan !== undefined && value > row.plan + 0.005
  const style = valueCellStyle(row, value, null)
  if (selected) style.backgroundColor = SELECTED_BG
  if (over) style.color = '#f28b82'
  return (
    <td
      data-testid={`projection-${testId}-cell`}
      data-over-plan={over ? 'true' : undefined}
      data-selected={selected ? 'true' : undefined}
      title={over ? `Over plan by ${fmt(value - row.plan!)}` : undefined}
      style={style}
    >
      {value === 0 && row.kind !== 'net' ? '–' : fmt(value)}
    </td>
  )
}

export function ProjectionTable({
  result,
  expanded,
  onToggle,
  onSelectCategory,
  selectedMonth = null,
}: {
  result: ProjectionResult
  expanded: ReadonlySet<ExpandKey>
  onToggle: (key: ExpandKey) => void
  onSelectCategory: (selection: OtherBreakdownSelection) => void
  /** Index of the month whose column is highlighted (all three Plan/Actual/Pending columns for the current month). */
  selectedMonth?: number | null
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  // Bring the highlighted column into view inside the horizontally scrolling container.
  useEffect(() => {
    if (selectedMonth === null) return
    centerInScroller(scrollRef.current, scrollRef.current?.querySelector<HTMLElement>('thead th[data-selected="true"]'))
  }, [selectedMonth])
  const isSel = (i: number) => selectedMonth === i
  const rows = useMemo(() => buildTableRows(result, expanded), [result, expanded])
  const labels = columnLabels(result.months)
  const { code, decimalPlaces } = result.currency
  const fmt = (n: number) => formatCurrency(n, code, decimalPlaces)

  const headStyle: React.CSSProperties = { padding: '6px 10px', textAlign: 'right', color: '#9aa0a6', fontWeight: 500, whiteSpace: 'nowrap' }
  const separator: React.CSSProperties = { borderRight: '1px solid #3c4043' }
  const selectedHead: React.CSSProperties = { backgroundColor: SELECTED_BG, borderTop: SELECTED_BORDER }
  const selectedHeadSub: React.CSSProperties = { backgroundColor: SELECTED_BG, borderBottom: SELECTED_BORDER }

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
    // With border-collapse the border scrolls away from a sticky cell: the shadow keeps the divider visible.
    boxShadow: 'inset -1px 0 0 #3c4043',
  }

  return (
    <div ref={scrollRef} data-testid="projection-table-scroll" style={{ overflowX: 'auto', border: '1px solid #3c4043', borderRadius: '6px' }}>
      <table style={{ borderCollapse: 'collapse', fontSize: '13px', fontFamily, width: '100%' }}>
        <thead>
          <tr>
            {/* No rowSpan: a sticky cell only covers its own row, so the second header row gets its own sticky cell. */}
            <th scope="col" style={{ ...stickyBase, color: '#9aa0a6', fontWeight: 500 }}>
              {code}
            </th>
            <th
              scope="colgroup"
              colSpan={3}
              data-testid="projection-column"
              data-selected={isSel(0) ? 'true' : undefined}
              style={{ ...headStyle, textAlign: 'center', borderBottom: '1px solid #3c4043', ...separator, ...(isSel(0) ? { backgroundColor: SELECTED_BG, borderTop: SELECTED_BORDER } : {}) }}
            >
              {monthLabel(result.months[0])}
            </th>
            {labels.slice(1).map((l, i) => (
              <th
                key={result.months[i + 1]}
                scope="col"
                rowSpan={2}
                data-testid="projection-column"
                data-selected={isSel(i + 1) ? 'true' : undefined}
                style={isSel(i + 1) ? { ...headStyle, ...selectedHead, borderBottom: SELECTED_BORDER } : headStyle}
              >
                {l}
              </th>
            ))}
          </tr>
          <tr style={{ borderBottom: '1px solid #3c4043' }}>
            <th scope="col" style={stickyBase} />
            <th scope="col" data-testid="projection-col-plan" data-selected={isSel(0) ? 'true' : undefined} style={isSel(0) ? { ...headStyle, ...selectedHeadSub } : headStyle}>
              Plan
            </th>
            <th scope="col" data-testid="projection-col-actual" data-selected={isSel(0) ? 'true' : undefined} style={isSel(0) ? { ...headStyle, ...selectedHeadSub } : headStyle}>
              Actual
            </th>
            <th scope="col" data-testid="projection-col-pending" data-selected={isSel(0) ? 'true' : undefined} style={{ ...headStyle, ...separator, ...(isSel(0) ? selectedHeadSub : {}) }}>
              Pending
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const toggleKey: ExpandKey | undefined = row.kind === 'group' ? row.groupKey : row.expandKey
            const open = toggleKey !== undefined && expanded.has(toggleKey)
            const isAccount = row.kind === 'account'
            const isDetail = isDetailKind(row)
            const rowBg = row.kind === 'balance' || row.kind === 'minBeforeIncome' || row.kind === 'cashBeforeIncome' ? BALANCE_BG : isAccount ? ACCOUNT_BG : undefined
            return (
              <tr
                key={row.key}
                data-testid={`projection-row-${row.key}`}
                style={{
                  borderTop: row.kind === 'outflow' ? '1px solid #3c4043' : undefined,
                  backgroundColor: rowBg,
                }}
              >
                <th
                  scope="row"
                  style={{
                    ...stickyBase,
                    backgroundColor: rowBg ?? '#1e1e1e',
                    color: isDetail ? '#9aa0a6' : row.kind === 'child' || isAccount ? '#bdc1c6' : '#e8eaed',
                    fontWeight: row.kind === 'child' || isAccount || isDetail ? 400 : 500,
                    fontSize: isDetail ? '12px' : undefined,
                    paddingLeft: isDetail ? '42px' : row.kind === 'child' || isAccount ? '26px' : '10px',
                  }}
                  title={isAccount ? accountLabelTitle(row.account!, result) : undefined}
                >
                  {row.kind === 'otherCategory' ? (
                    <button
                      type="button"
                      onClick={() => onSelectCategory({ rowLabel: row.parentLabel ?? '', category: row.category! })}
                      aria-label={`Show transactions of ${row.category!.category}`}
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', fontFamily, fontSize: '12px', textAlign: 'left' }}
                    >
                      {row.label}
                    </button>
                  ) : toggleKey !== undefined ? (
                    <>
                    <button
                      type="button"
                      onClick={() => onToggle(toggleKey)}
                      aria-expanded={open}
                      aria-label={`${open ? 'Collapse' : 'Expand'} ${row.label}`}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        color: 'inherit',
                        fontFamily,
                        fontSize: '13px',
                        fontWeight: 500,
                      }}
                    >
                      <span aria-hidden="true" style={{ color: '#9aa0a6', marginRight: '6px' }}>
                        {open ? '▼' : '▶'}
                      </span>
                      {row.label}
                    </button>
                    {row.budget && <BudgetTag budget={row.budget} fmt={fmt} />}
                    </>
                  ) : (
                    <>
                      {row.label}
                      {row.budget && <BudgetTag budget={row.budget} fmt={fmt} />}
                      {isAccount && row.account?.kind === 'card' && (
                        <span
                          data-testid="account-card-tag"
                          style={{ marginLeft: '6px', padding: '0 6px', border: '1px solid #3c4043', borderRadius: '8px', color: '#9aa0a6', fontSize: '11px' }}
                        >
                          card
                        </span>
                      )}
                    </>
                  )}
                </th>
                <PlanActualCell testId="plan" row={row} value={row.plan} fmt={fmt} selected={isSel(0)} />
                <PlanActualCell testId="actual" row={row} value={row.actual} fmt={fmt} overPlan selected={isSel(0)} />
                {row.kind === 'otherCategory' && result.months.map((m, i) => (
                  <td
                    key={m}
                    data-selected={isSel(i) ? 'true' : undefined}
                    style={{ ...valueCellStyle(row, 0, null), ...(i === 0 ? separator : {}), ...(isSel(i) ? { backgroundColor: SELECTED_BG } : {}) }}
                  />
                ))}
                {row.values.map((v, i) => {
                  const cell = row.cells?.[i]
                  return (
                    <td
                      key={result.months[i]}
                      title={rowCellTitle(row, i, result, fmt)}
                      data-manual={cell?.manual ? 'true' : undefined}
                      data-estimated={cell?.estimated ? 'true' : undefined}
                      data-range={cell?.range ? 'true' : undefined}
                      data-negative={isNegativeBalance(row, v) ? 'true' : undefined}
                      data-selected={isSel(i) ? 'true' : undefined}
                      data-testid={i === 0 ? 'projection-pending-cell' : undefined}
                      style={{ ...valueCellStyle(row, v, cell), ...(i === 0 ? separator : {}), ...(isSel(i) ? { backgroundColor: SELECTED_BG } : {}) }}
                    >
                      {rowCellText(row, v, fmt)}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
