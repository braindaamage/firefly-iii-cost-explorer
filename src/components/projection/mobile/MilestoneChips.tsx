import type { ProjectionResult } from 'firefly-cashflow-engine'
import { milestoneItems } from '../../../lib/projection-milestones'
import { fontFamily } from '../shared'

/** Milestones as horizontally swipeable chips («Cash ≥ 0 from · Dec 27»). */
export function MilestoneChips({ result, fmt }: { result: ProjectionResult; fmt: (n: number) => string }) {
  const items = milestoneItems(result, fmt)
  if (!items) return null
  return (
    <section
      data-testid="projection-milestones"
      aria-label="Milestones"
      style={{ display: 'flex', gap: '6px', overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: '2px', fontFamily }}
    >
      {items.map((it) => (
        <span
          key={it.key}
          data-testid="projection-milestone"
          style={{
            flex: '0 0 auto',
            border: `1px solid ${it.color ? '#8c3a35' : '#3c4043'}`,
            borderRadius: '999px',
            padding: '5px 10px',
            fontSize: '12px',
            whiteSpace: 'nowrap',
            color: it.color ?? '#e8eaed',
          }}
        >
          <span style={{ color: '#9aa0a6' }}>{it.label}</span> · <span data-testid="projection-milestone-value">{it.value}</span>
        </span>
      ))}
    </section>
  )
}
