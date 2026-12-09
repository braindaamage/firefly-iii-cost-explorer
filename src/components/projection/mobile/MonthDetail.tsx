import { useMemo, useState } from 'react'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import { buildTableRows, columnLabels } from '../../../lib/projection-rows'
import type { ExpandKey, TableRow } from '../../../lib/projection-rows'
import type { OtherBreakdownSelection } from '../OtherBreakdownDrawer'
import { BudgetTag } from '../ProjectionTable'
import {
  NEGATIVE_COLOR,
  accountLabelTitle,
  fontFamily,
  isDetailKind,
  isOutflowRow,
  rowCellText,
  rowCellTitle,
  valueCellStyle,
} from '../shared'

const GRAY = '#9aa0a6'

function labelColor(row: TableRow): string {
  if (isDetailKind(row)) return GRAY
  if (row.kind === 'child' || row.kind === 'account') return '#bdc1c6'
  return '#e8eaed'
}

function indent(row: TableRow): number {
  if (isDetailKind(row)) return 30
  if (row.kind === 'child' || row.kind === 'account') return 16
  return 2
}

const plainButton: React.CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
  color: 'inherit',
  fontFamily,
  fontSize: 'inherit',
  fontWeight: 'inherit',
  textAlign: 'left',
  minWidth: 0,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
}

function DetailRow({
  row,
  month,
  result,
  fmt,
  expanded,
  onToggle,
  onSelectCategory,
}: {
  row: TableRow
  month: number
  result: ProjectionResult
  fmt: (n: number) => string
  expanded: ReadonlySet<ExpandKey>
  onToggle: (key: ExpandKey) => void
  onSelectCategory: (selection: OtherBreakdownSelection) => void
}) {
  const [infoOpen, setInfoOpen] = useState(false)
  const isCategory = row.kind === 'otherCategory'
  const isAccount = row.kind === 'account'
  // Category rows of an Other row only have an Actual (current month); a later month has nothing to break down.
  const noValue = isCategory && month > 0
  const toggleKey: ExpandKey | undefined = row.kind === 'group' ? row.groupKey : row.expandKey
  const canToggle = toggleKey !== undefined && !(String(toggleKey).startsWith('other:') && month > 0)
  const open = toggleKey !== undefined && expanded.has(toggleKey)

  const value = isCategory ? (row.actual ?? 0) : (row.values[month] ?? 0)
  const info = isCategory ? undefined : rowCellTitle(row, month, result, fmt)
  const infoText = [info, isAccount ? accountLabelTitle(row.account!, result) : undefined].filter(Boolean).join('\n')

  // Current month: Plan / Actual of the row go under the amount (the amount itself is the Pending column).
  const planActual: { text: string; over: boolean }[] = []
  // Nothing to say when both are zero or missing (Income, Planned payments... often have neither).
  const hasPlanActual = (row.plan ?? 0) !== 0 || (row.actual ?? 0) !== 0
  if (month === 0 && !isCategory && hasPlanActual) {
    if (row.plan !== undefined) planActual.push({ text: `Plan ${fmt(row.plan)}`, over: false })
    if (row.actual !== undefined) {
      planActual.push({ text: `Actual ${fmt(row.actual)}`, over: isOutflowRow(row) && row.plan !== undefined && row.actual > row.plan + 0.005 })
    }
  }

  const key = row.kind === 'group' || row.kind === 'outflow' || row.kind === 'net' || row.kind === 'balance' || row.kind === 'minBeforeIncome' || row.kind === 'cashBeforeIncome'
  const fontSize = isDetailKind(row) ? '12px' : isAccount || row.kind === 'child' ? '12px' : '13px'
  const amountStyle = { ...valueCellStyle(row, value, row.cells?.[month] ?? null), padding: 0, fontSize: undefined }

  const amount = (
    <span style={{ display: 'block', textAlign: 'right', flexShrink: 0 }}>
      <span data-testid="projection-month-amount" style={{ ...amountStyle, display: 'block' }}>
        {isCategory ? fmt(value) : rowCellText(row, value, fmt)}
      </span>
    </span>
  )
  // Plan / Actual go on their own line under label and amount, full width, so a long label never pushes them out of the card.
  const subline =
    planActual.length > 0 ? (
      <span
        data-testid="projection-month-plan-actual"
        style={{ flexBasis: '100%', minWidth: 0, textAlign: 'right', fontSize: '11px', color: GRAY, whiteSpace: 'normal', overflowWrap: 'anywhere' }}
      >
        {planActual.map((p, i) => (
          <span key={p.text} style={p.over ? { color: NEGATIVE_COLOR } : undefined}>
            {i > 0 ? ' · ' : ''}
            {p.text}
          </span>
        ))}
      </span>
    ) : null

  if (noValue) return null

  return (
    <>
      <div
        data-testid={`projection-month-row-${row.key}`}
        onClick={infoText ? () => setInfoOpen((o) => !o) : undefined}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '2px 8px',
          minWidth: 0,
          padding: `9px 2px 9px ${indent(row)}px`,
          borderBottom: '1px solid #2a2b2e',
          fontSize,
          fontWeight: key ? 500 : 400,
          color: labelColor(row),
          cursor: infoText ? 'pointer' : undefined,
        }}
      >
        <div style={{ minWidth: 0, flex: '1 1 0', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 6px', overflowWrap: 'anywhere' }}>
          {isCategory ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onSelectCategory({ rowLabel: row.parentLabel ?? '', category: row.category! })
              }}
              aria-label={`Show transactions of ${row.category!.category}`}
              style={plainButton}
            >
              {row.label}
            </button>
          ) : canToggle ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onToggle(toggleKey!)
              }}
              aria-expanded={open}
              aria-label={`${open ? 'Collapse' : 'Expand'} ${row.label}`}
              style={plainButton}
            >
              <span aria-hidden="true" style={{ color: GRAY, fontSize: '10px', width: '10px' }}>
                {open ? '▾' : '▸'}
              </span>
              {row.label}
            </button>
          ) : (
            <span>{row.label}</span>
          )}
          {row.budget && <BudgetTag budget={row.budget} fmt={fmt} />}
          {isAccount && row.account?.kind === 'card' && (
            <span style={{ padding: '0 6px', border: '1px solid #3c4043', borderRadius: '8px', color: GRAY, fontSize: '11px' }}>card</span>
          )}
        </div>
        {infoText ? (
          <button
            type="button"
            aria-expanded={infoOpen}
            aria-label={`Details of ${row.label}`}
            onClick={(e) => {
              e.stopPropagation()
              setInfoOpen((o) => !o)
            }}
            style={{ ...plainButton, textAlign: 'right', display: 'block', cursor: 'pointer' }}
          >
            {amount}
          </button>
        ) : (
          amount
        )}
        {subline}
      </div>
      {infoOpen && infoText && (
        <div data-testid="projection-month-info" style={{ padding: '6px 2px 6px 16px', fontSize: '12px', color: GRAY, whiteSpace: 'pre-wrap', borderBottom: '1px solid #2a2b2e' }}>
          {infoText}
        </div>
      )}
    </>
  )
}

/**
 * One month of the projection as a full-width list (label on the left, amount on the right),
 * built from the same rows as the table (`buildTableRows`) and sharing its expand state.
 */
export function MonthDetail({
  result,
  month,
  expanded,
  onToggle,
  onSelectCategory,
  fmt,
}: {
  result: ProjectionResult
  month: number
  expanded: ReadonlySet<ExpandKey>
  onToggle: (key: ExpandKey) => void
  onSelectCategory: (selection: OtherBreakdownSelection) => void
  fmt: (n: number) => string
}) {
  const rows = useMemo(() => buildTableRows(result, expanded), [result, expanded])
  const short = (result.cashBeforeIncome.value[month] ?? 0) < 0
  return (
    <div data-testid="projection-month-detail" style={{ display: 'flex', flexDirection: 'column', fontFamily }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '4px' }}>
        <b data-testid="projection-month-title" style={{ fontSize: '14px', fontWeight: 500, color: '#e8eaed' }}>
          {columnLabels(result.months)[month]}
        </b>
        <span style={{ fontSize: '12px', color: short ? NEGATIVE_COLOR : '#81c995' }}>{short ? '● cash shortfall' : '● ok'}</span>
      </div>
      {rows.map((row) => (
        <DetailRow
          key={row.key}
          row={row}
          month={month}
          result={result}
          fmt={fmt}
          expanded={expanded}
          onToggle={onToggle}
          onSelectCategory={onSelectCategory}
        />
      ))}
    </div>
  )
}
