// Plot geometry, fixed here so a click can be mapped to a month without asking recharts (see monthIndexAt).
export const MARGIN = { top: 8, right: 8, left: 0, bottom: 0 }
export const Y_AXIS_WIDTH = 52
export const X_AXIS_HEIGHT = 30

/**
 * Month under a point of the chart, from its coordinates relative to the chart box: the whole vertical band of
 * each category counts (a tiny or negative bar is as easy to hit as a tall one); the axes and margins return null.
 * recharts' own `activeTooltipIndex` is not used: it is a string|null that lags behind a click without a prior
 * mousemove (a tap on a phone), so it picked the wrong month.
 */
export function monthIndexAt(x: number, y: number, width: number, height: number, months: number): number | null {
  const left = MARGIN.left + Y_AXIS_WIDTH
  const right = width - MARGIN.right
  const top = MARGIN.top
  const bottom = height - MARGIN.bottom - X_AXIS_HEIGHT
  if (months <= 0 || right <= left || x < left || x >= right || y < top || y > bottom) return null
  return Math.min(months - 1, Math.floor(((x - left) / (right - left)) * months))
}
