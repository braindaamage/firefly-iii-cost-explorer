import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeProjection, renderCard } from './helpers'

vi.mock('../../../hooks/useBreakpoint', () => ({ useBreakpoint: vi.fn(() => 'desktop') }))
vi.mock('../../../api/categories', () => ({ fetchCategories: vi.fn(async () => []) }))
vi.mock('../../../lib/projection-csv', () => ({ exportProjectionCSV: vi.fn() }))

// jsdom has no layout, so recharts' ResponsiveContainer draws nothing: months are picked through the
// visually hidden buttons (`Select <month>`) that ProjectionChart renders under the chart.
describe('CashflowProjectionCard desktop: chart and selected month', () => {
  beforeEach(() => vi.clearAllMocks())

  const selected = () => document.querySelectorAll('[data-selected="true"]')

  it('shows the chart right above the table, with no month selected', () => {
    renderCard(makeProjection())
    const chart = screen.getByTestId('projection-chart')
    const table = screen.getByTestId('projection-table-scroll')
    expect(chart.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(chart.nextElementSibling).toBe(table)
    expect(selected()).toHaveLength(0)
    expect(screen.queryByTestId('projection-month-strip')).not.toBeInTheDocument()
  })

  it('highlights a future month column (header and every cell) and clears it on a second click', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getByRole('button', { name: 'Select Dec 26' }))
    const rows = document.querySelectorAll('[data-testid="projection-table-scroll"] tbody tr').length
    // header + one cell per row (the month is a single column)
    expect(selected()).toHaveLength(1 + rows)
    expect(screen.getAllByTestId('projection-column')[1]).toHaveAttribute('data-selected', 'true')
    expect(screen.getAllByTestId('projection-column')[1]).toHaveStyle({ backgroundColor: 'rgba(138, 180, 248, 0.12)' })
    expect(screen.getByRole('button', { name: 'Select Dec 26' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Select Dec 26' }))
    expect(selected()).toHaveLength(0)
  })

  it('highlights the three Plan/Actual/Pending columns of the current month', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getByRole('button', { name: 'Select Nov 26' }))
    expect(screen.getAllByTestId('projection-column')[0]).toHaveAttribute('data-selected', 'true')
    for (const id of ['projection-col-plan', 'projection-col-actual', 'projection-col-pending']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-selected', 'true')
    }
    const rows = document.querySelectorAll('[data-testid="projection-table-scroll"] tbody tr').length
    expect(selected()).toHaveLength(1 + 3 + 3 * rows)
    const variable = screen.getByTestId('projection-row-variable').querySelectorAll('td')
    expect([...variable].slice(0, 3).every((td) => td.getAttribute('data-selected') === 'true')).toBe(true)
    expect(variable[3]).not.toHaveAttribute('data-selected')
  })

  it('moves the highlight when another month is picked', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getByRole('button', { name: 'Select Dec 26' }))
    await user.click(screen.getByRole('button', { name: 'Select Jan 27' }))
    expect(screen.getAllByTestId('projection-column')[1]).not.toHaveAttribute('data-selected')
    expect(screen.getAllByTestId('projection-column')[2]).toHaveAttribute('data-selected', 'true')
  })

  describe('click on the chart itself', () => {
    // Box at (100, 50) of 400x200: plot x 152..492 (3 months, ~113px each), y 58..220.
    function mockBox() {
      const plot = screen.getByTestId('projection-chart-plot')
      plot.getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 200, right: 500, bottom: 250, x: 100, y: 50, toJSON: () => ({}) })
      return plot
    }

    it('selects the month under the click even without a previous mousemove', () => {
      renderCard(makeProjection())
      const plot = mockBox()
      fireEvent.click(plot, { clientX: 100 + 300, clientY: 50 + 100 }) // Jan 27 band
      expect(screen.getAllByTestId('projection-column')[2]).toHaveAttribute('data-selected', 'true')
      expect(screen.getAllByTestId('projection-column')[0]).not.toHaveAttribute('data-selected')
      fireEvent.click(plot, { clientX: 100 + 70, clientY: 50 + 60 }) // Nov 26 band, top of the plot (no bar there)
      expect(screen.getAllByTestId('projection-column')[0]).toHaveAttribute('data-selected', 'true')
    })

    it('ignores clicks on the axes and margins', () => {
      renderCard(makeProjection())
      const plot = mockBox()
      fireEvent.click(plot, { clientX: 100 + 10, clientY: 50 + 100 }) // Y axis
      fireEvent.click(plot, { clientX: 100 + 200, clientY: 50 + 190 }) // X axis labels
      fireEvent.click(plot, { clientX: 100 + 396, clientY: 50 + 100 }) // right margin
      expect(selected()).toHaveLength(0)
    })
  })

  it('keeps the fixed first column in both header rows (no rowSpan)', () => {
    renderCard(makeProjection())
    const first = screen.getByTestId('projection-col-plan').closest('tr')!.firstElementChild as HTMLElement
    expect(first.tagName).toBe('TH')
    expect(first).toHaveStyle({ position: 'sticky', left: '0px' })
    expect(first).toHaveStyle({ backgroundColor: '#1e1e1e' })
    const top = screen.getAllByTestId('projection-column')[0].closest('tr')!.firstElementChild as HTMLElement
    expect(top).not.toHaveAttribute('rowspan')
    expect(top).toHaveStyle({ position: 'sticky' })
  })
})
