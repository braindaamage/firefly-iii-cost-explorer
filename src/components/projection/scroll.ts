/**
 * Scroll `container` horizontally so that `el` ends up centered, without moving the page
 * (unlike `scrollIntoView`, which also scrolls every ancestor).
 */
export function centerInScroller(container: HTMLElement | null, el: HTMLElement | null | undefined) {
  if (!container || !el) return
  const c = container.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  const delta = r.left + r.width / 2 - (c.left + c.width / 2)
  if (!delta) return
  const left = container.scrollLeft + delta
  if (typeof container.scrollTo === 'function') container.scrollTo({ left, behavior: 'smooth' })
  else container.scrollLeft = left
}
