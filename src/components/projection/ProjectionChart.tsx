import { useMemo } from 'react'
import { Bar, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import { formatCurrencyShort } from '../../lib/formatters'
import { formatCurrency } from '../../lib/format-currency'
import { buildTableRows, monthLabel } from '../../lib/projection-rows'
import { MARGIN, X_AXIS_HEIGHT, Y_AXIS_WIDTH, monthIndexAt } from './chartGeometry'
import { fontFamily } from './shared'

const BLUE = '#8ab4f8'
const RED = '#f28b82'
const YELLOW = '#fdd663'
const DIMMED = 0.45

const NO_EXPANDED: ReadonlySet<never> = new Set()

// Same trick as SpendingTrendChart: the tooltip must stay above the table's sticky header/column.
const TOOLTIP_Z_INDEX = 20

// Visually hidden but focusable: recharts draws SVG without per-bar controls, so these give keyboard/screen-reader
// users (and the tests, since jsdom has no layout and ResponsiveContainer renders nothing) one button per month.
const srOnly: React.CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
}

interface Point {
  label: string
  balance: number
  cash: number
}

function ChartTooltip({
  active,
  payload,
  label,
  fmt,
}: {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: Point }>
  label?: string | number
  fmt: (n: number) => string
}) {
  const p = payload?.[0]?.payload
  if (!active || !p) return null
  const line = (color: string, name: string, value: number) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#e8eaed', marginBottom: '2px' }}>
      <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: color, flexShrink: 0 }} />
      <span style={{ color: '#9aa0a6' }}>{name}:</span>
      <span style={{ color: value < 0 ? RED : '#e8eaed', fontVariantNumeric: 'tabular-nums' }}>{fmt(value)}</span>
    </div>
  )
  return (
    <div style={{ backgroundColor: '#2d2d2d', border: '1px solid #3c4043', borderRadius: '8px', padding: '8px 12px', fontFamily }}>
      <div style={{ fontWeight: 600, fontSize: '12px', color: '#e8eaed', marginBottom: '4px' }}>{label}</div>
      {line(p.balance < 0 ? RED : BLUE, 'Balance', p.balance)}
      {line(YELLOW, 'Cash before income', p.cash)}
    </div>
  )
}

/**
 * Month-end Balance (bars, red when negative) and Cash before income (line) per month.
 * Selecting a month (click or tap) calls `onSelectMonth(index)`; the selected month is drawn opaque and the rest dimmed.
 */
export function ProjectionChart({
  result,
  selectedMonth,
  onSelectMonth,
  height,
}: {
  result: ProjectionResult
  selectedMonth: number | null
  onSelectMonth: (index: number) => void
  height: number
}) {
  const { code, decimalPlaces } = result.currency
  const fmt = (n: number) => formatCurrency(n, code, decimalPlaces)
  const data = useMemo<Point[]>(() => {
    const rows = buildTableRows(result, NO_EXPANDED)
    const balance = rows.find((r) => r.kind === 'balance')?.values ?? []
    const cash = rows.find((r) => r.kind === 'cashBeforeIncome')?.values ?? []
    return result.months.map((m, i) => ({ label: monthLabel(m), balance: balance[i] ?? 0, cash: cash[i] ?? 0 }))
  }, [result])

  return (
    <div data-testid="projection-chart" style={{ position: 'relative', width: '100%' }}>
      <div
        data-testid="projection-chart-plot"
        style={{ height: `${height}px`, cursor: 'pointer' }}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          const i = monthIndexAt(e.clientX - box.left, e.clientY - box.top, box.width, box.height, data.length)
          if (i !== null) onSelectMonth(i)
        }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={MARGIN}
          >
            <XAxis dataKey="label" height={X_AXIS_HEIGHT} tick={{ fill: '#9aa0a6', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              tickFormatter={(v: number) => formatCurrencyShort(v, code)}
              tick={{ fill: '#9aa0a6', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={Y_AXIS_WIDTH}
            />
            <Tooltip
              wrapperStyle={{ zIndex: TOOLTIP_Z_INDEX }}
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              content={({ active, payload, label }) => (
                <ChartTooltip active={active} payload={payload as ReadonlyArray<{ payload?: Point }>} label={label} fmt={fmt} />
              )}
            />
            <ReferenceLine y={0} stroke="#5f6368" strokeDasharray="3 3" />
            <Bar dataKey="balance" name="Balance" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {data.map((d, i) => (
                <Cell
                  key={d.label}
                  fill={d.balance < 0 ? RED : BLUE}
                  fillOpacity={selectedMonth === null || selectedMonth === i ? 1 : DIMMED}
                />
              ))}
            </Bar>
            <Line
              dataKey="cash"
              name="Cash before income"
              stroke={YELLOW}
              strokeWidth={2}
              isAnimationActive={false}
              dot={({ cx, cy, payload, index }: { cx?: number; cy?: number; payload?: Point; index?: number }) => (
                <circle key={index} cx={cx} cy={cy} r={3} fill={payload && payload.cash < 0 ? RED : YELLOW} />
              )}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div role="group" aria-label="Select month" style={srOnly}>
        {data.map((d, i) => (
          <button key={d.label} type="button" aria-label={`Select ${d.label}`} aria-pressed={selectedMonth === i} onClick={() => onSelectMonth(i)} />
        ))}
      </div>
      <div style={{ display: 'flex', gap: '14px', fontSize: '11px', color: '#9aa0a6', fontFamily, marginTop: '2px' }}>
        <span><span style={{ color: BLUE }}>■</span> Balance</span>
        <span><span style={{ color: YELLOW }}>●</span> Cash before income</span>
      </div>
    </div>
  )
}
