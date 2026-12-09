import { describe, it, expect } from 'vitest'
import { monthIndexAt } from '../chartGeometry'

// Box 400x200, 6 months: plot area x 52..392 (Y axis 52px, right margin 8), y 8..170 (top margin 8, X axis 30px).
describe('monthIndexAt', () => {
  const at = (x: number, y: number) => monthIndexAt(x, y, 400, 200, 6)

  it('maps the whole vertical band of each month, wherever the bar is', () => {
    expect(at(60, 10)).toBe(0)
    expect(at(60, 169)).toBe(0)
    expect(at(52 + 56.7 * 3 + 5, 100)).toBe(3)
    expect(at(391, 100)).toBe(5)
  })

  it('ignores the axes and the margins', () => {
    expect(at(10, 100)).toBeNull() // Y axis
    expect(at(395, 100)).toBeNull() // right margin
    expect(at(100, 3)).toBeNull() // top margin
    expect(at(100, 185)).toBeNull() // X axis labels
  })

  it('returns null without months or room', () => {
    expect(monthIndexAt(100, 100, 400, 200, 0)).toBeNull()
    expect(monthIndexAt(100, 100, 40, 200, 6)).toBeNull()
  })
})
