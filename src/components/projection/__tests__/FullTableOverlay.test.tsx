import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { FullTableOverlay } from '../mobile/FullTableOverlay'
import { RESULT } from './fixtures'

function overlay(extra: Partial<React.ComponentProps<typeof FullTableOverlay>>) {
  const onClose = vi.fn()
  const view = render(
    <FullTableOverlay result={RESULT} expanded={new Set()} onToggle={vi.fn()} onSelectCategory={vi.fn()} selectedMonth={null} onClose={onClose} {...extra} />,
  )
  return { onClose, ...view }
}

describe('FullTableOverlay Escape', () => {
  it('closes on Escape', () => {
    const { onClose } = overlay({})
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('leaves Escape to the category drawer while it is open on top', () => {
    const { onClose, rerender } = overlay({ escapeSuspended: true })
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
    rerender(
      <FullTableOverlay result={RESULT} expanded={new Set()} onToggle={vi.fn()} onSelectCategory={vi.fn()} selectedMonth={null} onClose={onClose} escapeSuspended={false} />,
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ignores an Escape another handler already consumed', () => {
    const { onClose } = overlay({})
    const e = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    e.preventDefault()
    document.dispatchEvent(e)
    expect(onClose).not.toHaveBeenCalled()
  })
})
