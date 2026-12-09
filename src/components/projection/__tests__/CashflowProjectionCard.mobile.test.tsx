import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CashflowProjectionCard } from '../CashflowProjectionCard'
import userEvent from '@testing-library/user-event'
import { makeProjection, renderCard } from './helpers'
import { RESULT } from './fixtures'
import { exportProjectionCSV } from '../../../lib/projection-csv'

vi.mock('../../../hooks/useBreakpoint', () => ({ useBreakpoint: vi.fn(() => 'mobile') }))
vi.mock('../../../api/categories', () => ({ fetchCategories: vi.fn(async () => []) }))
vi.mock('../../../lib/projection-csv', () => ({ exportProjectionCSV: vi.fn() }))

const detail = () => screen.getByTestId('projection-month-detail')

describe('CashflowProjectionCard mobile', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders chart, month strip and detail instead of the table', () => {
    renderCard(makeProjection())
    expect(screen.queryByTestId('projection-table-scroll')).not.toBeInTheDocument()
    expect(screen.queryAllByTestId('projection-column')).toHaveLength(0)
    expect(screen.getByTestId('projection-chart')).toBeInTheDocument()
    expect(screen.getByTestId('projection-month-strip')).toBeInTheDocument()
    expect(detail()).toBeInTheDocument()
  })

  it('has one chip per month with its balance and a red/green cash bar', () => {
    renderCard(makeProjection())
    const chips = within(screen.getByTestId('projection-month-strip')).getAllByTestId('projection-month-chip')
    expect(chips).toHaveLength(RESULT.months.length)
    expect(chips[0]).toHaveTextContent('Nov 26 · now')
    expect(chips[0]).toHaveTextContent('€850')
    expect(chips[1]).toHaveTextContent('Dec 26')
    expect(chips[2]).toHaveTextContent('-€1.3k')
    expect(chips[2]).toHaveTextContent('-€1.3k')
    // Balance red when negative
    expect(within(chips[2]).getByText('-€1.3k')).toHaveStyle({ color: '#f28b82' })
    expect(within(chips[0]).getByText('€850')).not.toHaveStyle({ color: '#f28b82' })
    // Cash before income: [900, -20, 500] -> only December is short
    const bars = screen.getAllByTestId('projection-month-chip-bar')
    expect(bars.map((b) => b.getAttribute('data-short'))).toEqual([null, 'true', null])
    expect(bars[1]).toHaveStyle({ backgroundColor: '#f28b82' })
    expect(bars[0]).toHaveStyle({ backgroundColor: '#81c995' })
    // first month selected by default
    expect(chips[0]).toHaveAttribute('aria-pressed', 'true')
    expect(chips[0]).toHaveStyle({ borderColor: '#8ab4f8' })
  })

  it('changes the detail when another month is picked in the strip or the chart', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Rest of Nov')
    await user.click(screen.getAllByTestId('projection-month-chip')[1])
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Dec 26')
    expect(screen.getByTestId('projection-month-row-variable')).toHaveTextContent(/600/)
    expect(screen.getByTestId('projection-month-row-variable')).not.toHaveTextContent('Plan')
    expect(detail()).toHaveTextContent('● cash shortfall')
    // Selecting through the chart works too and never deselects on mobile
    await user.click(screen.getByRole('button', { name: 'Select Jan 27' }))
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Jan 27')
    await user.click(screen.getByRole('button', { name: 'Select Jan 27' }))
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Jan 27')
    expect(screen.getAllByTestId('projection-month-chip')[2]).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows Plan and Actual under the amount for the current month only', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    const row = screen.getByTestId('projection-month-row-variable')
    expect(within(row).getByTestId('projection-month-amount')).toHaveTextContent(/100/)
    expect(within(row).getByTestId('projection-month-plan-actual')).toHaveTextContent(/Plan .*400.* · Actual .*450/)
    // actual above plan on an outflow row is red, like in the table
    expect(within(row).getByText(/Actual/)).toHaveStyle({ color: '#f28b82' })
    await user.click(screen.getAllByTestId('projection-month-chip')[1])
    expect(within(screen.getByTestId('projection-month-row-variable')).queryByTestId('projection-month-plan-actual')).not.toBeInTheDocument()
  })

  it('expands and collapses groups and the Balance accounts with the same toggle as the table', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    expect(screen.queryByTestId('projection-month-row-variable:Food')).not.toBeInTheDocument()
    expect(screen.getByTestId('projection-month-row-payments:m100')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Expand Variable spending' }))
    expect(screen.getByTestId('projection-month-row-variable:Food')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Collapse Planned payments' }))
    expect(screen.queryByTestId('projection-month-row-payments:m100')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Expand Balance' }))
    expect(screen.getByTestId('projection-month-row-account:3')).toHaveTextContent('Visa')
    expect(screen.getByTestId('projection-month-row-account:3')).toHaveTextContent('card')
    expect(screen.getByTestId('projection-month-row-cardDetail:3:payment')).toBeInTheDocument()
  })

  it('shows the tooltip text of a cell under its row when the row is tapped', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getAllByTestId('projection-month-chip')[1])
    const row = screen.getByTestId('projection-month-row-payments:m100')
    expect(within(row).queryByTestId('projection-month-info')).not.toBeInTheDocument()
    expect(screen.queryByTestId('projection-month-info')).not.toBeInTheDocument()
    await user.click(row)
    expect(screen.getByTestId('projection-month-info')).toHaveTextContent(/Range: .*1,?400.*–.*1,?600.* · Dates: 2026-12-21 · Items: m100-1/)
    await user.click(row)
    expect(screen.queryByTestId('projection-month-info')).not.toBeInTheDocument()
    // Min. before income carries its own title
    await user.click(screen.getByTestId('projection-month-row-minBeforeIncome'))
    expect(screen.getByTestId('projection-month-info')).toHaveTextContent('Lowest total balance on 2026-12-20 before the income of 2026-12-28')
  })

  it('opens and closes the full table in an overlay', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    expect(screen.queryByTestId('projection-full-table')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /View full table/ }))
    const overlay = screen.getByRole('dialog', { name: 'Full projection table' })
    expect(overlay).toHaveStyle({ backgroundColor: '#121212' })
    expect(within(overlay).getByTestId('projection-table-scroll')).toBeInTheDocument()
    expect(within(overlay).getAllByTestId('projection-column')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Close full table' }))
    expect(screen.queryByTestId('projection-full-table')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /View full table/ }))
    await user.keyboard('{Escape}')
    expect(screen.queryByTestId('projection-full-table')).not.toBeInTheDocument()
  })

  it('keeps Range, Settings and Export CSV in the ⋯ menu, with the existing handlers', async () => {
    const user = userEvent.setup()
    const projection = makeProjection()
    renderCard(projection)
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Range mode' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'More options' }))
    const menu = screen.getByTestId('projection-more-menu')
    await user.click(within(menu).getByRole('button', { name: 'max' }))
    expect(projection.setRangeMode).toHaveBeenCalledWith('max')
    await user.click(within(menu).getByRole('button', { name: 'Export CSV' }))
    expect(exportProjectionCSV).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('projection-more-menu')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'More options' }))
    await user.click(screen.getByRole('button', { name: 'Open projection settings' }))
    expect(projection.refetchConfig).toHaveBeenCalled()
    expect(screen.queryByTestId('projection-more-menu')).not.toBeInTheDocument()
  })

  it('shows scenario and horizon selects on one row', async () => {
    const user = userEvent.setup()
    const projection = makeProjection({ scenarios: [{ id: 's1', name: 'A very long scenario name that does not fit in a phone' }] as never })
    renderCard(projection)
    const scenario = screen.getByRole('combobox', { name: 'Scenario' })
    const horizon = screen.getByRole('combobox', { name: 'Horizon months' })
    expect(scenario.parentElement).toBe(horizon.parentElement)
    expect(scenario).toHaveStyle({ minWidth: '0' })
    await user.selectOptions(scenario, 's1')
    expect(projection.setScenario).toHaveBeenCalledWith('s1')
    await user.selectOptions(horizon, '24')
    expect(projection.setHorizonMonths).toHaveBeenCalledWith(24)
  })

  it('folds the secondary sections, with a counter where it applies', () => {
    renderCard(makeProjection())
    const meta = screen.getByTestId('projection-fold-meta')
    expect(meta.tagName).toBe('DETAILS')
    expect(meta).not.toHaveAttribute('open')
    expect(within(meta).getByTestId('projection-meta')).toHaveTextContent('Starting balance')
    expect(screen.getByTestId('projection-fold-legend').tagName).toBe('DETAILS')
    expect(screen.getByTestId('projection-fold-needs')).toHaveTextContent('Account needs · 1')
    expect(screen.getByTestId('projection-fold-warnings')).toHaveTextContent(/Warnings · \d+/)
    expect(screen.getByTestId('projection-fold-warnings')).not.toHaveAttribute('open')
  })

  it('opens a fold on tap', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(within(screen.getByTestId('projection-fold-legend')).getByText('Legend'))
    expect(screen.getByTestId('projection-fold-legend')).toHaveAttribute('open')
  })

  it('shows milestones as chips', () => {
    renderCard(makeProjection())
    const chips = screen.getAllByTestId('projection-milestone')
    expect(chips.length).toBeGreaterThanOrEqual(4)
    expect(screen.getByTestId('projection-milestones')).toHaveTextContent('Cash ≥ 0 from · Dec 26')
  })

  it('tapping a warning that belongs to a month selects that month', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(within(screen.getByTestId('projection-fold-warnings')).getByText(/^Warnings/))
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Rest of Nov')
    // Cash before income is negative in Dec 26 only
    await user.click(screen.getByTestId('projection-warning-cash-run'))
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Dec 26')
    await user.click(screen.getByRole('button', { name: 'Select Jan 27' }))
    await user.click(screen.getByTestId('projection-warning-total-run'))
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Dec 26')
  })

  it('shows the mobile skeleton while loading', () => {
    renderCard(makeProjection({ status: 'loading', result: null }))
    const sk = screen.getByTestId('projection-skeleton')
    expect(sk).toHaveAttribute('aria-busy', 'true')
    expect(sk.querySelectorAll('[data-skeleton-block]').length).toBeGreaterThan(10)
  })

  it('hides «Plan · Actual» when both are zero or missing', () => {
    renderCard(makeProjection())
    // payments:q3 has plan 0 and actual 0
    const row = screen.getByTestId('projection-month-row-payments:q3')
    expect(within(row).queryByTestId('projection-month-plan-actual')).not.toBeInTheDocument()
    expect(row).not.toHaveTextContent('Plan')
    // Balance has neither
    expect(within(screen.getByTestId('projection-month-row-balance')).queryByTestId('projection-month-plan-actual')).not.toBeInTheDocument()
  })

  it('opens the row details from the amount button with the keyboard', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getAllByTestId('projection-month-chip')[1])
    const btn = screen.getByRole('button', { name: 'Details of Renta M100' })
    expect(btn.querySelector('div')).toBeNull() // valid HTML: only phrasing content inside a button
    btn.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('projection-month-info')).toHaveTextContent(/Range:/)
    expect(btn).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Enter}')
    expect(screen.queryByTestId('projection-month-info')).not.toBeInTheDocument()
  })

  it('moves focus into the full table, locks the page scroll and restores both on close', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    const opener = screen.getByRole('button', { name: /View full table/ })
    await user.click(opener)
    expect(screen.getByRole('button', { name: 'Close full table' })).toHaveFocus()
    expect(document.body.style.overflow).toBe('hidden')
    await user.keyboard('{Escape}')
    expect(screen.queryByTestId('projection-full-table')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('forgets a month that fell out of range when the horizon shrinks', async () => {
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const ui = (p: ReturnType<typeof makeProjection>) => (
      <QueryClientProvider client={client}>
        <CashflowProjectionCard projection={p} baseUrl="https://ff.example.com" token="t" />
      </QueryClientProvider>
    )
    const { rerender } = render(ui(makeProjection()))
    await user.click(screen.getAllByTestId('projection-month-chip')[2])
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Jan 27')
    rerender(ui(makeProjection({ result: { ...RESULT, months: RESULT.months.slice(0, 2) } })))
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Rest of Nov')
    rerender(ui(makeProjection()))
    expect(screen.getByTestId('projection-month-title')).toHaveTextContent('Rest of Nov')
  })

  describe('layout that never widens the page', () => {
    const withReminder = {
      ...RESULT,
      reminders: [
        { scopeId: 's', scopeName: 'Escenario con un nombre muy largo', reminderId: 'r', text: 'Recordatorio con un texto largo', dueDate: '2026-12-20', daysLeft: 21, overdue: false },
      ],
    }

    it('wraps the legend instead of using nowrap lines', async () => {
      const user = userEvent.setup()
      renderCard(makeProjection())
      await user.click(within(screen.getByTestId('projection-fold-legend')).getByText('Legend'))
      const legend = screen.getByTestId('projection-legend')
      expect(legend).toHaveAttribute('data-compact', 'true')
      expect(legend.firstElementChild).toHaveStyle({ overflowWrap: 'anywhere' })
      expect(legend.firstElementChild).not.toHaveStyle({ whiteSpace: 'nowrap' })
    })

    it('lists the transfers of the selected month instead of the desktop table', async () => {
      const user = userEvent.setup()
      renderCard(makeProjection())
      await user.click(screen.getByRole('button', { name: /Projected transfers/ }))
      const box = screen.getByTestId('account-transfers')
      expect(box.querySelector('table')).toBeNull()
      expect(box).toHaveTextContent('No transfers in Nov 26')
      await user.click(screen.getAllByTestId('projection-month-chip')[1])
      expect(screen.getByTestId('transfers-group-cardPayment')).toHaveTextContent('Card payments')
      expect(screen.getByTestId('transfers-route-cardPayment-1>3')).toHaveTextContent('2026-12-05')
      expect(screen.getByTestId('transfers-cell')).toHaveTextContent(/400/)
      // the Allocation transfer belongs to Jan 27 and is left out of Dec 26
      expect(screen.queryByTestId('transfers-group-allocation')).not.toBeInTheDocument()
      await user.click(screen.getAllByTestId('projection-month-chip')[2])
      expect(screen.getByTestId('transfers-group-allocation')).toBeInTheDocument()
      expect(screen.queryByTestId('transfers-group-cardPayment')).not.toBeInTheDocument()
    })

    it('shows Warnings as a single level: summary in the fold, no inner toggle, stacked items', async () => {
      const user = userEvent.setup()
      renderCard(makeProjection({ result: withReminder }))
      const fold = screen.getByTestId('projection-fold-warnings')
      expect(fold).toHaveTextContent(/Warnings · 1 reminder · .*to check/)
      await user.click(within(fold).getByText(/^Warnings/))
      expect(screen.queryByTestId('projection-warnings-toggle')).not.toBeInTheDocument()
      expect(within(fold).queryByText(/Warnings:/)).not.toBeInTheDocument()
      const reminder = screen.getByTestId('projection-reminder')
      expect(reminder).toHaveAttribute('data-compact', 'true')
      expect(reminder).toHaveStyle({ display: 'flex', flexDirection: 'column' })
      expect(reminder.style.gridTemplateColumns).toBe('')
      expect(screen.getByTestId('projection-warning-cash-run')).toHaveStyle({ flexWrap: 'wrap' })
      expect(screen.getByTestId('projection-warning-noHistory').style.gridTemplateColumns).toBe('')
    })

    it('puts Plan · Actual on its own full-width line that can wrap', () => {
      renderCard(makeProjection())
      expect(screen.getByTestId('projection-month-row-variable')).toHaveStyle({ flexWrap: 'wrap' })
      const sub = within(screen.getByTestId('projection-month-row-variable')).getByTestId('projection-month-plan-actual')
      expect(sub).toHaveStyle({ flexBasis: '100%', whiteSpace: 'normal', textAlign: 'right' })
    })
  })
})
