import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ProjectionSkeleton } from '../ProjectionSkeleton'

function blocks() {
  return Array.from(screen.getByTestId('projection-skeleton').querySelectorAll<HTMLElement>('[data-skeleton-block]'))
}

describe('ProjectionSkeleton', () => {
  it.each([false, true])('has the test id, aria-busy and pulsing #2d2d2d blocks (mobile=%s)', (mobile) => {
    render(<ProjectionSkeleton mobile={mobile} />)
    const sk = screen.getByTestId('projection-skeleton')
    expect(sk).toHaveAttribute('aria-busy', 'true')
    const all = blocks()
    expect(all.length).toBeGreaterThan(10)
    for (const b of all) {
      expect(b.style.animation).toContain('pulse 1.5s ease-in-out infinite')
      expect(b.style.backgroundColor).toBe('rgb(45, 45, 45)')
    }
    // staggered delays
    expect(new Set(all.map((b) => b.style.animationDelay)).size).toBeGreaterThan(3)
  })

  it('desktop: chart block of 200px and a table of 9 rows by 6 months', () => {
    render(<ProjectionSkeleton mobile={false} />)
    expect(blocks().some((b) => b.style.height === '200px')).toBe(true)
    // 9 table rows: 1 label + 6 month blocks each
    expect(blocks().filter((b) => b.style.flex === '1 1 0%').length).toBe(9 * 6)
  })

  it('mobile: chart block of 170px, 6 chips and 10 list rows', () => {
    render(<ProjectionSkeleton mobile />)
    expect(blocks().some((b) => b.style.height === '170px')).toBe(true)
    expect(blocks().filter((b) => b.style.flex === '0 0 78px').length).toBe(6)
    expect(blocks().filter((b) => b.style.width === '72px').length).toBe(10)
  })
})
