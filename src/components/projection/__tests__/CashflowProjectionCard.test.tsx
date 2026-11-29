import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CashflowProjectionCard } from '../CashflowProjectionCard'
import type { UseProjectionResult } from '../../../hooks/useProjection'
import { CONFIG, RESULT } from './fixtures'

vi.mock('../../../hooks/useBreakpoint', () => ({ useBreakpoint: vi.fn(() => 'desktop') }))
vi.mock('../../../api/categories', () => ({ fetchCategories: vi.fn(async () => [{ id: '1', name: 'Food' }]) }))
vi.mock('../../../lib/projection-csv', () => ({ exportProjectionCSV: vi.fn() }))

function makeProjection(over: Partial<UseProjectionResult> = {}): UseProjectionResult {
  return {
    status: 'ok',
    error: null,
    result: RESULT,
    data: null,
    config: CONFIG,
    configReady: true,
    configError: null,
    refetchConfig: vi.fn(async () => ({ config: CONFIG, updatedAt: 1 })),
    isFetching: false,
    horizonMonths: 12,
    setHorizonMonths: vi.fn(),
    rangeMode: 'mid',
    setRangeMode: vi.fn(),
    saveConfig: vi.fn(async () => {}),
    retry: vi.fn(),
    ...over,
  }
}

function renderCard(projection: UseProjectionResult) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <CashflowProjectionCard projection={projection} baseUrl="https://ff.example.com" token="t" />
    </QueryClientProvider>,
  )
}

describe('CashflowProjectionCard', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders the current month as Plan/Actual/Pending followed by the future months', () => {
    renderCard(makeProjection())
    const cols = screen.getAllByTestId('projection-column').map((c) => c.textContent)
    expect(cols).toEqual(['Nov 26', 'Dec 26', 'Jan 27'])
    expect(screen.getByTestId('projection-col-plan')).toHaveTextContent('Plan')
    expect(screen.getByTestId('projection-col-actual')).toHaveTextContent('Actual')
    expect(screen.getByTestId('projection-col-pending')).toHaveTextContent('Pending')
    expect(screen.getAllByTestId('projection-column')[0]).toHaveAttribute('colspan', '3')
    expect(screen.getByText('Cash flow projection')).toBeInTheDocument()
  })

  it('renders plan and actual cells in order before the pending cell', () => {
    renderCard(makeProjection())
    const cells = within(screen.getByTestId('projection-row-variable')).getAllByRole('cell')
    expect(cells).toHaveLength(5)
    expect(cells[0]).toHaveTextContent(/400/)
    expect(cells[1]).toHaveTextContent(/450/)
    expect(cells[2]).toHaveTextContent(/100/)
    expect(cells[2]).toHaveStyle({ borderRight: '1px solid #3c4043' })
    expect(cells[3]).toHaveTextContent(/600/)
    const balance = within(screen.getByTestId('projection-row-balance')).getAllByRole('cell')
    expect(balance[0]).toBeEmptyDOMElement()
    expect(balance[1]).toBeEmptyDOMElement()
    const net = within(screen.getByTestId('projection-row-net')).getAllByRole('cell')
    expect(net[0]).toHaveTextContent(/1,?050/)
    expect(net[1]).toHaveTextContent(/1,?000/)
  })

  it('marks an outflow actual above plan in red with an over-plan title, and not income or on-plan rows', () => {
    renderCard(makeProjection())
    const variable = within(screen.getByTestId('projection-row-variable')).getAllByRole('cell')
    expect(variable[1]).toHaveAttribute('data-over-plan', 'true')
    expect(variable[1]).toHaveStyle({ color: '#f28b82' })
    expect(variable[1].getAttribute('title')).toMatch(/^Over plan by .*50/)
    expect(variable[0]).not.toHaveStyle({ color: '#f28b82' })
    const outflow = within(screen.getByTestId('projection-row-outflow')).getAllByRole('cell')
    expect(outflow[1]).toHaveAttribute('data-over-plan', 'true')
    const income = within(screen.getByTestId('projection-row-income')).getAllByRole('cell')
    expect(income[1]).not.toHaveAttribute('data-over-plan')
    const bills = within(screen.getByTestId('projection-row-bills')).getAllByRole('cell')
    expect(bills[1]).not.toHaveAttribute('title')
  })

  it('collapses groups by default except Planned payments, and toggles them', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    expect(screen.queryByTestId('projection-row-variable:Food')).not.toBeInTheDocument()
    expect(screen.getByTestId('projection-row-payments:m100')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Expand Variable spending' }))
    expect(screen.getByTestId('projection-row-variable:Food')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Collapse Planned payments' }))
    expect(screen.queryByTestId('projection-row-payments:m100')).not.toBeInTheDocument()
  })

  it('shows negative balance in red', () => {
    renderCard(makeProjection())
    const cells = within(screen.getByTestId('projection-row-balance')).getAllByRole('cell')
    expect(cells[4]).toHaveAttribute('data-negative', 'true')
    expect(cells[4]).toHaveStyle({ color: '#f28b82' })
    expect(cells[2]).not.toHaveAttribute('data-negative')
  })

  it('marks manual, estimated and range cells with tooltips', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getByRole('button', { name: 'Expand Variable spending' }))

    const food = within(screen.getByTestId('projection-row-variable:Food')).getAllByRole('cell')
    expect(food[2]).toHaveAttribute('data-estimated', 'true')
    expect(food[2]).toHaveStyle({ color: '#f9ab00' })

    const travel = within(screen.getByTestId('projection-row-variable:Travel')).getAllByRole('cell')
    expect(travel[3]).toHaveAttribute('data-manual', 'true')
    expect(travel[3].getAttribute('title')).toContain('Manual override')
    expect(travel[3].getAttribute('title')).toContain('trip-1')

    const payment = within(screen.getByTestId('projection-row-payments:m100')).getAllByRole('cell')
    expect(payment[3]).toHaveAttribute('data-range', 'true')
    expect(payment[3].getAttribute('title')).toMatch(/1.?400.*–.*1.?600/)
    expect(payment[3].getAttribute('title')).toContain('2026-12-21')
  })

  it('shows a legend under the table explaining the cell formats', () => {
    renderCard(makeProjection())
    const legend = screen.getByTestId('projection-legend')
    expect(legend).toHaveTextContent(/automatic/)
    expect(legend).toHaveTextContent(/manual/)
    expect(legend).toHaveTextContent(/estimated/)
    expect(legend).toHaveTextContent(/negative balance/)
    expect(legend).toHaveTextContent(/Plan \/ Actual \/ Pending: current month as planned, real so far in Firefly/)
    expect(legend).toHaveTextContent(/actual over plan/)
  })

  it('renders meta line with history, rates and starting balance', () => {
    renderCard(makeProjection())
    const meta = screen.getByTestId('projection-meta').textContent ?? ''
    expect(meta).toContain('2026-05-01–2026-11-29 (5 months)')
    expect(meta).toContain('USD ×0.9200 (2026-11-20)')
    expect(meta).toContain('Starting balance')
  })

  it('shows debts with payoff month or "Beyond horizon"', () => {
    renderCard(makeProjection())
    expect(within(screen.getByTestId('debt-d1')).getByText('Paid off: Jan 27')).toBeInTheDocument()
    expect(within(screen.getByTestId('debt-d2')).getByText('Beyond horizon')).toBeInTheDocument()
  })

  it('lists account needs only for future months in the horizon', () => {
    renderCard(makeProjection())
    const section = screen.getByRole('region', { name: 'Account needs' })
    expect(section.textContent).toContain('BBVA Negocios needs')
    expect(section.textContent).toContain('before 2026-12-21')
    expect(section.textContent).not.toContain('2026-10-05')
  })

  it('renders warnings as chips', () => {
    renderCard(makeProjection())
    expect(screen.getByTestId('projection-warning-negativeBalance')).toHaveTextContent('Balance goes negative in Jan 27')
    expect(screen.getByTestId('projection-warning-noHistory')).toBeInTheDocument()
  })

  it('renders the staleRate and invalidBill warnings like any other', () => {
    const result = {
      ...RESULT,
      warnings: [
        { code: 'staleRate' as const, currency: 'USD', message: 'USD rate is 12 days old' },
        { code: 'invalidBill' as const, itemId: 'b9', message: 'Subscription b9 has an invalid date' },
      ],
    }
    renderCard(makeProjection({ result }))
    expect(screen.getByTestId('projection-warning-staleRate')).toHaveTextContent('USD rate is 12 days old')
    expect(screen.getByTestId('projection-warning-invalidBill')).toHaveTextContent('invalid date')
  })

  it('shows skeleton while loading and an error with retry', async () => {
    const user = userEvent.setup()
    const { unmount } = renderCard(makeProjection({ status: 'loading', result: null }))
    expect(screen.getByTestId('projection-skeleton')).toBeInTheDocument()
    unmount()

    const retry = vi.fn()
    renderCard(makeProjection({ status: 'error', result: null, error: new Error('boom'), retry }))
    expect(screen.getByRole('alert')).toHaveTextContent('boom')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalled()
  })

  it('changes horizon and range mode through the controls', async () => {
    const user = userEvent.setup()
    const projection = makeProjection()
    renderCard(projection)
    await user.click(screen.getByRole('button', { name: '24' }))
    expect(projection.setHorizonMonths).toHaveBeenCalledWith(24)
    await user.click(screen.getByRole('button', { name: 'max' }))
    expect(projection.setRangeMode).toHaveBeenCalledWith('max')
    const input = screen.getByLabelText('Horizon months')
    await user.clear(input)
    await user.type(input, '9')
    expect(projection.setHorizonMonths).toHaveBeenLastCalledWith(9)
    expect(screen.getByRole('button', { name: '12' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('exports CSV with the expanded groups', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getByRole('button', { name: 'Export CSV' }))
    const { exportProjectionCSV } = await import('../../../lib/projection-csv')
    expect(exportProjectionCSV).toHaveBeenCalledWith(RESULT, new Set(['payments']))
  })

  it('shows overdue account needs of the current month with their sum and an overdue mark', () => {
    const today = RESULT.meta.today
    const result = {
      ...RESULT,
      accountNeeds: [{ accountId: '7', accountName: 'BBVA Negocios', month: RESULT.months[0], amount: 750, earliestDate: '2000-01-20' }],
    }
    renderCard(makeProjection({ result }))
    const section = screen.getByRole('region', { name: 'Account needs' })
    expect(section.textContent).toContain('BBVA Negocios needs')
    expect(section.textContent).toContain('750')
    expect(within(section).getByTestId('account-need-overdue')).toHaveTextContent('overdue')
    expect('2000-01-20' < today).toBe(true)
  })

  it('disables the gear without a loaded config and explains why', () => {
    renderCard(makeProjection({ configReady: false, configError: new Error('boom') }))
    const gear = screen.getByRole('button', { name: 'Open projection settings' })
    expect(gear).toBeDisabled()
    expect(gear.getAttribute('title')).toContain('boom')
  })

  it('re-reads the config when opening and mounts the panel with the fresh copy', async () => {
    const user = userEvent.setup()
    const fresh = { ...CONFIG, historyMonths: 11 }
    const refetchConfig = vi.fn(async () => ({ config: fresh, updatedAt: 2 }))
    renderCard(makeProjection({ refetchConfig }))
    await user.click(screen.getByRole('button', { name: 'Open projection settings' }))
    expect(refetchConfig).toHaveBeenCalledTimes(1)
    expect(await screen.findByLabelText('History months')).toHaveValue(11)
  })

  it('does not open the panel when the refetch fails', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection({ refetchConfig: vi.fn(async () => null) }))
    await user.click(screen.getByRole('button', { name: 'Open projection settings' }))
    expect(screen.queryByTestId('projection-settings')).not.toBeInTheDocument()
  })

  it('opens the settings panel from the gear button', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getByRole('button', { name: 'Open projection settings' }))
    expect(await screen.findByTestId('projection-settings')).toBeInTheDocument()
  })
})
