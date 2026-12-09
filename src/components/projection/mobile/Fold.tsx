import { useState } from 'react'
import { fontFamily } from '../shared'

/** Collapsed-by-default section: a `<details>` with a title, an optional count and a ▸/▾ marker. */
export function Fold({
  title,
  count,
  testId,
  accent,
  defaultOpen = false,
  children,
}: {
  title: string
  count?: number
  testId?: string
  /** Colour of the title (e.g. amber when there is something urgent inside). */
  accent?: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <details
      data-testid={testId}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      style={{ borderTop: '1px solid #3c4043', paddingTop: '8px', fontFamily }}
    >
      <summary
        className="fold-summary"
        style={{ fontSize: '12px', color: accent ?? '#9aa0a6', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', listStyle: 'none' }}
      >
        <span>
          {title}
          {count !== undefined ? ` · ${count}` : ''}
        </span>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
      </summary>
      <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '10px' }}>{children}</div>
    </details>
  )
}
