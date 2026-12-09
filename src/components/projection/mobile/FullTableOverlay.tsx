import { useEffect, useRef } from 'react'
import type { ProjectionResult } from 'firefly-cashflow-engine'
import type { ExpandKey } from '../../../lib/projection-rows'
import type { OtherBreakdownSelection } from '../OtherBreakdownDrawer'
import { ProjectionTable } from '../ProjectionTable'
import { buttonStyle, fontFamily } from '../shared'

// Below the transaction drawers (999/1000) so the breakdown of an "Other" category opens on top of the table.
const OVERLAY_Z_INDEX = 900

/** The complete projection table on a full-screen layer (scrolls horizontally), for comparing months on a phone. */
export function FullTableOverlay({
  result,
  expanded,
  onToggle,
  onSelectCategory,
  selectedMonth,
  onClose,
  escapeSuspended = false,
  returnFocusTo,
}: {
  result: ProjectionResult
  expanded: ReadonlySet<ExpandKey>
  onToggle: (key: ExpandKey) => void
  onSelectCategory: (selection: OtherBreakdownSelection) => void
  selectedMonth: number | null
  onClose: () => void
  /** True while something opened from the table (the category drawer) is on top: Escape then belongs to it. */
  escapeSuspended?: boolean
  /** Element that gets the focus back when the overlay closes (the «View full table» button). */
  returnFocusTo?: React.RefObject<HTMLElement | null>
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  // Latest values for the listener, which is registered once.
  const live = useRef({ onClose, escapeSuspended })
  useEffect(() => {
    live.current = { onClose, escapeSuspended }
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || live.current.escapeSuspended) return
      live.current.onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Focus the close button on open, give the focus back on close, and keep the page behind from scrolling.
  useEffect(() => {
    const opener = returnFocusTo?.current
    closeRef.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
      opener?.focus()
    }
  }, [returnFocusTo])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full projection table"
      data-testid="projection-full-table"
      style={{ position: 'fixed', inset: 0, zIndex: OVERLAY_Z_INDEX, backgroundColor: '#121212', display: 'flex', flexDirection: 'column', fontFamily }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid #3c4043' }}>
        <span style={{ color: '#e8eaed', fontSize: '14px', fontWeight: 500 }}>Cash flow projection</span>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close full table" style={buttonStyle}>
          Close
        </button>
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: '12px' }}>
        <ProjectionTable result={result} expanded={expanded} onToggle={onToggle} onSelectCategory={onSelectCategory} selectedMonth={selectedMonth} />
      </div>
    </div>
  )
}
