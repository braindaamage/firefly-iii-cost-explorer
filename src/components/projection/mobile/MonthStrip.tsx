import { useEffect, useRef } from 'react'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import { monthLabel } from '../../../lib/projection-rows'
import { centerInScroller } from '../scroll'
import { NEGATIVE_COLOR, fontFamily } from '../shared'
import { formatCompact } from './format'

const OK_COLOR = '#81c995'

/**
 * Swipeable strip with one chip per month: its end-of-month Balance (red when negative) and a bar
 * that is red when Cash before income goes negative that month, green otherwise.
 */
export function MonthStrip({
  result,
  selectedMonth,
  onSelectMonth,
}: {
  result: ProjectionResult
  selectedMonth: number
  onSelectMonth: (index: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const chip = ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    centerInScroller(ref.current, chip)
  }, [selectedMonth])

  return (
    <div
      ref={ref}
      data-testid="projection-month-strip"
      style={{ display: 'flex', gap: '6px', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', fontFamily }}
    >
      {result.months.map((m, i) => {
        const selected = i === selectedMonth
        const balance = result.balance[i] ?? 0
        const cashShort = (result.cashBeforeIncome.value[i] ?? 0) < 0
        return (
          <button
            key={m}
            type="button"
            data-testid="projection-month-chip"
            aria-pressed={selected}
            onClick={() => onSelectMonth(i)}
            style={{
              flex: '0 0 78px',
              scrollSnapAlign: 'start',
              border: `1px solid ${selected ? '#8ab4f8' : '#3c4043'}`,
              borderRadius: '8px',
              padding: '6px 8px',
              background: selected ? 'rgba(138, 180, 248, 0.08)' : 'none',
              color: '#e8eaed',
              textAlign: 'left',
              cursor: 'pointer',
              fontFamily,
            }}
          >
            <div style={{ fontSize: '11px', color: '#9aa0a6', whiteSpace: 'nowrap' }}>
              {monthLabel(m)}
              {i === 0 ? ' · now' : ''}
            </div>
            <div style={{ fontSize: '12px', fontVariantNumeric: 'tabular-nums', color: balance < 0 ? NEGATIVE_COLOR : '#e8eaed' }}>
              {formatCompact(balance, result.currency.code)}
            </div>
            <div
              data-testid="projection-month-chip-bar"
              data-short={cashShort ? 'true' : undefined}
              style={{ height: '3px', borderRadius: '2px', marginTop: '4px', backgroundColor: cashShort ? NEGATIVE_COLOR : OK_COLOR }}
            />
          </button>
        )
      })}
    </div>
  )
}
