import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CashflowProjectionCard } from '../CashflowProjectionCard'
import type { UseProjectionResult } from '../../../hooks/useProjection'
import { CONFIG, RESULT, RESULT_WITH_OTHER, resultWithBudget } from './fixtures'
import type { ActiveReminder } from 'firefly-cashflow-engine'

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
    scenario: 'base',
    setScenario: vi.fn(),
    scenarios: [],
    scenarioInfo: null,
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

  describe('Min. before income row', () => {
    const cells = () => within(screen.getByTestId('projection-row-minBeforeIncome')).getAllByRole('cell')

    it('comes right after Balance with empty Plan/Actual and the engine values', () => {
      renderCard(makeProjection())
      const ids = screen.getAllByRole('row').map((r) => r.getAttribute('data-testid')).filter(Boolean)
      expect(ids.indexOf('projection-row-minBeforeIncome')).toBe(ids.indexOf('projection-row-balance') + 1)
      expect(screen.getByTestId('projection-row-minBeforeIncome')).toHaveTextContent('Min. before income')
      const c = cells()
      expect(c[0]).toBeEmptyDOMElement()
      expect(c[1]).toBeEmptyDOMElement()
      expect(c[2].textContent).toMatch(/800/)
      expect(c[4].textContent).toMatch(/300/)
    })

    it('goes after the account rows when Balance is expanded', async () => {
      renderCard(makeProjection())
      await userEvent.setup().click(screen.getByRole('button', { name: 'Expand Balance' }))
      const ids = screen.getAllByRole('row').map((r) => r.getAttribute('data-testid')).filter(Boolean)
      expect(ids.indexOf('projection-row-minBeforeIncome')).toBe(ids.indexOf('projection-row-account:unassigned') + 1)
    })

    it('paints negative values red', () => {
      renderCard(makeProjection())
      expect(cells()[3]).toHaveAttribute('data-negative', 'true')
      expect(cells()[3]).toHaveStyle({ color: '#f28b82' })
      expect(cells()[2]).not.toHaveAttribute('data-negative')
    })

    it('explains each cell in its tooltip, with variants for missing dates', () => {
      renderCard(makeProjection())
      expect(cells()[2]).toHaveAttribute('title', 'Lowest total balance on 2026-11-25 before the income of 2026-11-30')
      expect(cells()[3]).toHaveAttribute('title', 'Lowest total balance on 2026-12-20 before the income of 2026-12-28')
      expect(cells()[4]).toHaveAttribute('title', "Lowest total balance before the month's income (no income this month)")
    })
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
    expect(legend).toHaveTextContent(/Min\. before income: lowest total balance of the month before its main income/)
  })

  it('renders meta line with history, rates and starting balance', () => {
    renderCard(makeProjection())
    const meta = screen.getByTestId('projection-meta').textContent ?? ''
    expect(meta).toContain('2026-05-01–2026-11-29 (5 months)')
    expect(meta).toContain('USD ×0.9200 (2026-11-20)')
    expect(meta).toContain('Starting balance')
  })

  it('does not render the Debts section', () => {
    renderCard(makeProjection())
    expect(screen.queryByRole('region', { name: 'Debts' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('debt-d1')).not.toBeInTheDocument()
  })

  it('lists account needs only for future months in the horizon', () => {
    renderCard(makeProjection())
    const section = screen.getByRole('region', { name: 'Account needs' })
    expect(section.textContent).toContain('BBVA Negocios needs')
    expect(section.textContent).toContain('before 2026-12-21')
    expect(section.textContent).not.toContain('2026-10-05')
  })

  it('shows account needs of the current and next month only, and hides the section otherwise', () => {
    const need = (month: string, name: string) => ({ accountId: name, accountName: name, month, amount: 10, earliestDate: `${month}-20` })
    const result = {
      ...RESULT,
      accountNeeds: [need('2026-11', 'Alpha'), need('2026-12', 'Beta'), need('2027-01', 'Gamma')],
    }
    const { unmount } = renderCard(makeProjection({ result }))
    const section = screen.getByRole('region', { name: 'Account needs' })
    expect(section.textContent).toContain('Alpha needs')
    expect(section.textContent).toContain('Beta needs')
    expect(section.textContent).not.toContain('Gamma')
    unmount()
    renderCard(makeProjection({ result: { ...RESULT, accountNeeds: [need('2027-01', 'Gamma')] } }))
    expect(screen.queryByRole('region', { name: 'Account needs' })).not.toBeInTheDocument()
  })

  describe('warnings section', () => {
    const open = async () => {
      await userEvent.click(screen.getByTestId('projection-warnings-toggle'))
    }
    const withWarnings = (over: Record<string, unknown>) => makeProjection({ result: { ...RESULT, ...over } as typeof RESULT })

    it('is collapsed by default with a summary, and expands on click', async () => {
      renderCard(makeProjection())
      const toggle = screen.getByTestId('projection-warnings-toggle')
      expect(toggle).toHaveTextContent('Warnings: 1 cash shortfall · 1 below zero · 1 to check')
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByTestId('projection-warnings-body')).not.toBeInTheDocument()
      await open()
      expect(screen.getByTestId('projection-warnings-body')).toBeInTheDocument()
      expect(screen.getByTestId('projection-warning-noHistory')).toHaveTextContent('No history available')
    })

    it('is hidden when every group is empty', () => {
      renderCard(withWarnings({ warnings: [], cashBeforeIncome: { value: [1, 2, 3], date: [null, null, null] }, minBeforeIncome: { ...RESULT.minBeforeIncome, value: [1, 2, 3] } }))
      expect(screen.queryByRole('region', { name: 'Warnings' })).not.toBeInTheDocument()
    })

    it('computes a single-month run with its accounts (cards excluded)', async () => {
      renderCard(makeProjection())
      await open()
      const row = screen.getByTestId('projection-warning-cash-run')
      expect(row).toHaveTextContent('Dec 26')
      expect(row).toHaveTextContent('-€20.00')
      expect(row).not.toHaveTextContent('worst')
      expect(row).toHaveTextContent('Checking')
      expect(row).not.toHaveTextContent('Visa')
      expect(row).not.toHaveTextContent('Dollar savings')
    })

    it('computes multi-month runs with the worst month, and splits separate runs', async () => {
      renderCard(
        withWarnings({
          months: ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03'],
          cashBeforeIncome: { value: [-5, -30, -10, 50, -1], date: [null, null, null, null, null] },
          minBeforeIncome: { ...RESULT.minBeforeIncome, value: [1, 1, 1, 1, 1] },
          accountBalances: {
            ...RESULT.accountBalances!,
            rows: RESULT.accountBalances!.rows.map((a) =>
              a.id === '1' ? { ...a, minBeforeIncomePrimary: [-5, -30, 0, 0, 0] } : a.id === '2' ? { ...a, minBeforeIncomePrimary: [0, 0, -10, 0, -1] } : a,
            ),
          },
          warnings: [],
        }),
      )
      await open()
      const rows = screen.getAllByTestId('projection-warning-cash-run')
      expect(rows).toHaveLength(2)
      expect(rows[0]).toHaveTextContent('Nov 26 → Jan 27')
      expect(rows[0]).toHaveTextContent('-€30.00')
      expect(rows[0]).toHaveTextContent('(worst Dec 26)')
      expect(rows[0]).toHaveTextContent('Checking, Dollar savings')
      expect(rows[1]).toHaveTextContent('Mar 27')
      expect(rows[1]).toHaveTextContent('Dollar savings')
    })

    it('falls back to insufficientFunds account names when no account row is negative', async () => {
      renderCard(
        withWarnings({
          accountBalances: { ...RESULT.accountBalances!, rows: RESULT.accountBalances!.rows.map((a) => ({ ...a, minBeforeIncomePrimary: a.minBeforeIncomePrimary.map(() => 5) })) },
          warnings: [{ code: 'insufficientFunds', month: '2026-12', accountId: '2', message: 'Not enough' }],
        }),
      )
      await open()
      expect(screen.getByTestId('projection-warning-cash-run')).toHaveTextContent('Dollar savings')
    })

    it('puts the original messages of the derived codes in each row tooltip', async () => {
      renderCard(
        withWarnings({
          warnings: [
            { code: 'shortCashBeforeIncome', month: '2026-12', message: 'Cash short in Dec' },
            { code: 'insufficientFunds', month: '2026-12', message: 'Insufficient in Dec' },
            { code: 'shortCashBeforeIncome', month: '2027-01', message: 'Outside the run' },
            { code: 'shortBeforeIncome', month: '2026-12', message: 'Total short in Dec' },
            { code: 'negativeBalance', month: '2026-12', message: 'Negative in Dec' },
            { code: 'negativeBalanceAtMax', month: '2026-12', message: 'Negative at max in Dec' },
          ],
        }),
      )
      await open()
      const cashTitle = screen.getByTestId('projection-warning-cash-run').getAttribute('title')
      expect(cashTitle).toContain('Cash short in Dec')
      expect(cashTitle).toContain('Insufficient in Dec')
      expect(cashTitle).not.toContain('Outside the run')
      expect(cashTitle).not.toContain('Total short')
      const totalRow = screen.getByTestId('projection-warning-total-run')
      expect(totalRow).toHaveTextContent('Dec 26')
      expect(totalRow).toHaveTextContent('-€50.00')
      const totalTitle = totalRow.getAttribute('title')
      expect(totalTitle).toContain('Total short in Dec')
      expect(totalTitle).toContain('Negative in Dec')
      expect(totalTitle).toContain('Negative at max in Dec')
      expect(totalTitle).not.toContain('Cash short')
    })

    it('"To check" excludes the derived codes and dedupes identical messages', async () => {
      const derived = ['insufficientFunds', 'shortCashBeforeIncome', 'shortBeforeIncome', 'negativeBalance', 'negativeBalanceAtMax', 'overdraft', 'topUpNeeded']
      renderCard(
        withWarnings({
          warnings: [
            ...derived.map((code) => ({ code, message: `derived ${code}` })),
            { code: 'staleRate', currency: 'USD', message: 'USD rate is 12 days old' },
            { code: 'staleRate', currency: 'USD', message: 'USD rate is 12 days old' },
            { code: 'invalidBill', itemId: 'b9', month: '2026-12', message: 'Subscription b9 has an invalid date' },
          ],
        }),
      )
      expect(screen.getByTestId('projection-warnings-toggle')).toHaveTextContent('2 to check')
      await open()
      const check = screen.getByTestId('projection-warnings-check')
      expect(within(check).getAllByTestId('projection-warning-staleRate')).toHaveLength(1)
      expect(check).toHaveTextContent('USD rate is 12 days old')
      expect(check).toHaveTextContent('Dec 26')
      expect(check).toHaveTextContent('invalid date')
      expect(check.textContent).not.toContain('derived')
    })
  })

  describe('notes block', () => {
    it('is hidden without notes', () => {
      renderCard(makeProjection())
      expect(screen.queryByTestId('projection-notes')).not.toBeInTheDocument()
    })

    it('shows each note with its scope name in bold and keeps line breaks', () => {
      const notes = [
        { scopeId: 'base', scopeName: 'Base', text: 'Esperar reembolso\nrevisar en enero' },
        { scopeId: 'alpha', scopeName: 'Alpha', text: 'Hipotesis de alquiler' },
      ]
      renderCard(makeProjection({ result: { ...RESULT, notes } }))
      const block = screen.getByTestId('projection-notes')
      expect(block).toHaveTextContent('Notes')
      const rows = within(block).getAllByTestId('projection-note')
      expect(rows).toHaveLength(2)
      expect(rows[0].querySelector('strong')).toHaveTextContent('Base')
      expect(rows[0]).toHaveTextContent('Esperar reembolso')
      expect(rows[0].textContent).toContain('Esperar reembolso\nrevisar en enero')
      expect(rows[0]).toHaveStyle({ whiteSpace: 'pre-wrap' })
      expect(rows[1].querySelector('strong')).toHaveTextContent('Alpha')
    })
  })

  describe('reminders group', () => {
    const rem = (over: Partial<ActiveReminder>): ActiveReminder => ({
      scopeId: 'base',
      scopeName: 'Base',
      reminderId: 'r1',
      text: 'Pagar IVA',
      dueDate: '2026-12-01',
      daysLeft: 10,
      overdue: false,
      ...over,
    })
    const withReminders = (reminders: ActiveReminder[], over: Record<string, unknown> = {}) =>
      makeProjection({ result: { ...RESULT, warnings: [], cashBeforeIncome: { value: [1, 2, 3], date: [null, null, null] }, minBeforeIncome: { ...RESULT.minBeforeIncome, value: [1, 2, 3] }, reminders, ...over } as typeof RESULT })

    it('is visible without unfolding when one is overdue or due within 3 days, in the given order, with scope of origin', () => {
      renderCard(
        withReminders([
          rem({ reminderId: 'late', text: 'Pago tarde', dueDate: '2026-11-27', daysLeft: -2, overdue: true, itemId: 'p1', itemDescription: 'Cuota M100', amount: 250 }),
          rem({ reminderId: 'soon', text: 'Revisar', dueDate: '2026-12-02', daysLeft: 3, scopeId: 'alpha', scopeName: 'Alpha' }),
          rem({ reminderId: 'later', text: 'Lejano', dueDate: '2026-12-20', daysLeft: 20 }),
        ]),
      )
      const group = screen.getByTestId('projection-warnings-reminders')
      expect(screen.queryByTestId('projection-warnings-toggle')).not.toBeInTheDocument()
      const rows = within(group).getAllByTestId('projection-reminder')
      expect(rows.map((r) => within(r).getByTestId('projection-reminder-when').textContent)).toEqual([
        'overdue 2 days',
        'in 3 days',
        'in 20 days',
      ])
      expect(rows[0]).toHaveTextContent('2026-11-27')
      expect(rows[0]).toHaveTextContent('Pago tarde')
      expect(rows[0]).toHaveTextContent('Cuota M100')
      expect(rows[0]).toHaveTextContent('250.00')
      expect(within(rows[0]).getByTestId('projection-reminder-scope')).toHaveTextContent('Base')
      expect(within(rows[1]).getByTestId('projection-reminder-scope')).toHaveTextContent('Alpha')
      expect(rows[1]).not.toHaveTextContent('250.00')
    })

    it('is the first group inside the folded body when none is urgent', async () => {
      renderCard(withReminders([rem({ daysLeft: 4 })], { warnings: [{ code: 'noHistory', message: 'No history available' }] }))
      expect(screen.queryByTestId('projection-warnings-reminders')).not.toBeInTheDocument()
      const toggle = screen.getByTestId('projection-warnings-toggle')
      expect(toggle).toHaveTextContent('Warnings: 1 reminder · 1 to check')
      await userEvent.click(toggle)
      const body = screen.getByTestId('projection-warnings-body')
      expect(body.firstElementChild).toBe(within(body).getByTestId('projection-warnings-reminders'))
      expect(within(body).getByTestId('projection-reminder-when')).toHaveTextContent('in 4 days')
    })

    it('says "today" and singular days', () => {
      renderCard(withReminders([rem({ daysLeft: 0 }), rem({ reminderId: 'b', daysLeft: -1, overdue: true })]))
      const whens = screen.getAllByTestId('projection-reminder-when').map((e) => e.textContent)
      expect(whens).toEqual(['today', 'overdue 1 day'])
    })

    it('puts reminderItemMissing in the general warnings list', async () => {
      renderCard(
        withReminders([], {
          warnings: [{ code: 'reminderItemMissing', itemId: 'gone', message: 'Reminder r9 points to missing item gone' }],
        }),
      )
      expect(screen.getByTestId('projection-warnings-toggle')).toHaveTextContent('1 to check')
      await userEvent.click(screen.getByTestId('projection-warnings-toggle'))
      expect(screen.getByTestId('projection-warning-reminderItemMissing')).toHaveTextContent('missing item gone')
    })

    it('renders nothing when there are no reminders and no warnings', () => {
      renderCard(withReminders([]))
      expect(screen.queryByRole('region', { name: 'Warnings' })).not.toBeInTheDocument()
    })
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
    expect(exportProjectionCSV).toHaveBeenCalledWith(RESULT, new Set(['payments']), 'base')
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

  describe('Cash before income row', () => {
    const ids = () => screen.getAllByRole('row').map((r) => r.getAttribute('data-testid')).filter(Boolean)
    const cells = () => within(screen.getByTestId('projection-row-cashBeforeIncome')).getAllByRole('cell')

    it('comes right after Min. before income with empty Plan/Actual and the engine values', () => {
      renderCard(makeProjection())
      expect(ids().indexOf('projection-row-cashBeforeIncome')).toBe(ids().indexOf('projection-row-minBeforeIncome') + 1)
      expect(screen.getByTestId('projection-row-cashBeforeIncome')).toHaveTextContent('Cash before income')
      const c = cells()
      expect(c[0]).toBeEmptyDOMElement()
      expect(c[1]).toBeEmptyDOMElement()
      expect(c[2].textContent).toMatch(/900/)
      expect(c[4].textContent).toMatch(/500/)
    })

    it('goes after the account rows when Min. before income is expanded and is not expandable', async () => {
      renderCard(makeProjection())
      await userEvent.setup().click(screen.getByRole('button', { name: 'Expand Min. before income' }))
      expect(ids().indexOf('projection-row-cashBeforeIncome')).toBe(ids().indexOf('projection-row-minAccount:unassigned') + 1)
      expect(screen.queryByRole('button', { name: /Cash before income/ })).not.toBeInTheDocument()
    })

    it('paints negative values red and uses the Balance background', () => {
      renderCard(makeProjection())
      expect(cells()[3]).toHaveAttribute('data-negative', 'true')
      expect(cells()[3]).toHaveStyle({ color: '#f28b82' })
      expect(cells()[2]).not.toHaveAttribute('data-negative')
      expect(screen.getByTestId('projection-row-cashBeforeIncome')).toHaveStyle({ backgroundColor: '#252525' })
    })

    it('has a tooltip with the day, or the start of the month', () => {
      renderCard(makeProjection())
      expect(cells()[2]).toHaveAttribute('title', "Lowest cash (accounts without cards) on 2026-11-26 before the month's income")
      expect(cells()[4]).toHaveAttribute('title', "Lowest cash (accounts without cards) at the start of the month before the month's income")
    })

    it('is explained in the legend', () => {
      renderCard(makeProjection())
      expect(screen.getByText(/Cash before income: lowest balance of the accounts that are not credit cards/)).toBeInTheDocument()
    })
  })

  describe('Min. before income row by account', () => {
    const withBalances = (over: Partial<typeof RESULT.accountBalances>) =>
      makeProjection({ result: { ...RESULT, accountBalances: { ...RESULT.accountBalances, ...over } } })
    const expandMin = async () => {
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Expand Min. before income' }))
      return user
    }
    const cells = (id: string) => within(screen.getByTestId(`projection-row-minAccount:${id}`)).getAllByRole('cell')

    it('is collapsed by default and toggles', async () => {
      renderCard(makeProjection())
      expect(screen.getByRole('button', { name: 'Expand Min. before income' })).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByTestId('projection-row-minAccount:1')).not.toBeInTheDocument()
      const user = await expandMin()
      expect(screen.getByRole('button', { name: 'Collapse Min. before income' })).toHaveAttribute('aria-expanded', 'true')
      const ids = screen.getAllByRole('row').map((r) => r.getAttribute('data-testid')).filter(Boolean)
      expect(ids.slice(ids.indexOf('projection-row-minBeforeIncome'))).toEqual(
        ['minBeforeIncome', 'minAccount:1', 'minAccount:2', 'minAccount:3', 'minAccount:unassigned', 'cashBeforeIncome'].map((k) => `projection-row-${k}`),
      )
      await user.click(screen.getByRole('button', { name: 'Collapse Min. before income' }))
      expect(screen.queryByTestId('projection-row-minAccount:1')).not.toBeInTheDocument()
    })

    it('has no toggle without account rows', () => {
      renderCard(withBalances({ rows: [] }))
      expect(screen.queryByRole('button', { name: /Expand Min. before income/ })).not.toBeInTheDocument()
    })

    it('shows primary-currency values with empty Plan/Actual, labels and card tag', async () => {
      renderCard(makeProjection())
      await expandMin()
      expect(cells('1')[0]).toBeEmptyDOMElement()
      expect(cells('1')[1]).toBeEmptyDOMElement()
      expect(cells('1')[2].textContent).toMatch(/730/)
      expect(cells('2')[2].textContent).toMatch(/460/)
      expect(cells('unassigned')[4].textContent).toMatch(/10/)
      expect(screen.getByTestId('projection-row-minAccount:unassigned')).toHaveTextContent('Unassigned')
      expect(within(screen.getByTestId('projection-row-minAccount:3')).getByTestId('account-card-tag')).toBeInTheDocument()
    })

    it('tooltip shows the account-currency amount and the date, or start of month', async () => {
      renderCard(makeProjection())
      await expandMin()
      expect(cells('1')[2].getAttribute('title')).toMatch(/730.* on 2026-11-25$/)
      expect(cells('2')[3].getAttribute('title')).toMatch(/(\$|US).*500.* on 2026-12-20$/)
      expect(cells('1')[4].getAttribute('title')).toMatch(/230.* at the start of the month$/)
    })

    it('paints negative assets red but not cards', async () => {
      renderCard(makeProjection())
      await expandMin()
      expect(cells('1')[3]).toHaveStyle({ color: '#f28b82' })
      expect(cells('1')[3]).toHaveAttribute('data-negative', 'true')
      expect(cells('3')[3].textContent).toMatch(/420/)
      expect(cells('3')[3]).not.toHaveStyle({ color: '#f28b82' })
      expect(cells('3')[3]).not.toHaveAttribute('data-negative')
    })

    it('shows a mismatch chip only when the breakdown does not match', () => {
      const { unmount } = renderCard(makeProjection())
      expect(screen.queryByTestId('account-min-mismatch')).not.toBeInTheDocument()
      unmount()
      renderCard(withBalances({ checkMinBeforeIncome: [0, 5, 0] }))
      const chip = screen.getByTestId('account-min-mismatch')
      expect(chip).toHaveTextContent('Account breakdown does not match Min. before income in: Dec 26')
      expect(chip).not.toHaveTextContent('Jan 27')
    })

    it('mentions the expansion in the legend', () => {
      renderCard(makeProjection())
      expect(screen.getByTestId('projection-legend')).toHaveTextContent('▶ expand to see where the money is at that moment')
    })
  })

  describe('Balance row by account', () => {
    const withBalances = (over: Partial<typeof RESULT.accountBalances>) =>
      makeProjection({ result: { ...RESULT, accountBalances: { ...RESULT.accountBalances, ...over } } })

    async function expandBalance() {
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Expand Balance' }))
      return user
    }
    const cells = (id: string) => within(screen.getByTestId(`projection-row-account:${id}`)).getAllByRole('cell')

    it('is collapsed by default and toggles from the Balance row', async () => {
      renderCard(makeProjection())
      const btn = screen.getByRole('button', { name: 'Expand Balance' })
      expect(btn).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByTestId('projection-row-account:1')).not.toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Balance by account' })).not.toBeInTheDocument()
      const user = await expandBalance()
      expect(screen.getByRole('button', { name: 'Collapse Balance' })).toHaveAttribute('aria-expanded', 'true')
      for (const id of ['1', '2', '3', 'unassigned']) expect(screen.getByTestId(`projection-row-account:${id}`)).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Collapse Balance' }))
      expect(screen.queryByTestId('projection-row-account:1')).not.toBeInTheDocument()
    })

    it('has no toggle when there is no account breakdown', () => {
      renderCard(withBalances({ rows: [] }))
      expect(screen.queryByRole('button', { name: /Expand Balance/ })).not.toBeInTheDocument()
      const { accountBalances: _omit, ...rest } = RESULT
      void _omit
      renderCard(makeProjection({ result: rest as unknown as typeof RESULT }))
      expect(screen.queryByRole('button', { name: /Expand Balance/ })).not.toBeInTheDocument()
    })

    it('shows account rows in engine order with empty Plan/Actual and end-of-month values per column', async () => {
      renderCard(makeProjection())
      await expandBalance()
      const order = screen.getAllByTestId(/^projection-row-account:/).map((r) => r.getAttribute('data-testid'))
      expect(order).toEqual(['account:1', 'account:2', 'account:3', 'account:unassigned'].map((k) => `projection-row-${k}`))
      const checking = cells('1')
      expect(checking[0]).toBeEmptyDOMElement()
      expect(checking[1]).toBeEmptyDOMElement()
      expect(checking[2].textContent).toMatch(/900/)
      expect(checking[3].textContent).toMatch(/1,500/)
      expect(checking[4].textContent).toMatch(/200/)
      // USD account: primary-currency values (460), not 500
      expect(cells('2')[2].textContent).toMatch(/460/)
      expect(cells('3')[3].textContent).toMatch(/0/)
    })

    describe('card detail sub-rows', () => {
      const ids = () => screen.getAllByTestId(/^projection-row-/).map((r) => r.getAttribute('data-testid')!.replace('projection-row-', ''))
      const detailCells = (d: string) => within(screen.getByTestId(`projection-row-cardDetail:3:${d}`)).getAllByRole('cell')

      it('appear right after the card row only when Balance is expanded', async () => {
        renderCard(makeProjection())
        expect(screen.queryByTestId('projection-row-cardDetail:3:payment')).not.toBeInTheDocument()
        await expandBalance()
        const order = ids()
        const i = order.indexOf('account:3')
        expect(order.slice(i, i + 5)).toEqual(['account:3', 'cardDetail:3:payment', 'cardDetail:3:installments', 'cardDetail:3:remaining', 'account:unassigned'])
        expect(screen.getByTestId('projection-row-cardDetail:3:payment')).toHaveTextContent('↳ Payment')
        expect(screen.getByTestId('projection-row-cardDetail:3:installments')).toHaveTextContent('↳ of which installments')
        expect(screen.getByTestId('projection-row-cardDetail:3:remaining')).toHaveTextContent('↳ Installments pending')
      })

      it('are not repeated under the Min. before income rows', async () => {
        renderCard(makeProjection())
        const user = userEvent.setup()
        await user.click(screen.getByRole('button', { name: 'Expand Min. before income' }))
        expect(screen.queryByTestId('projection-row-cardDetail:3:payment')).not.toBeInTheDocument()
      })

      it('show primary-currency values, dashes for zero, empty Plan/Actual and no red', async () => {
        renderCard(makeProjection())
        await expandBalance()
        const pay = detailCells('payment')
        expect(pay[0]).toBeEmptyDOMElement()
        expect(pay[1]).toBeEmptyDOMElement()
        expect(pay[2].textContent).toMatch(/400/)
        expect(pay[3].textContent).toBe('–')
        expect(pay[4].textContent).toMatch(/150/)
        expect(detailCells('installments')[2].textContent).toMatch(/100/)
        expect(detailCells('remaining')[4].textContent).toMatch(/250/)
        for (const c of pay) expect(c).not.toHaveStyle({ color: '#f28b82' })
      })

      it('hides installment rows when the card has none', async () => {
        const rows = RESULT.accountBalances.rows.map((r) => (r.card ? { ...r, card: { ...r.card, hasInstallments: false } } : r))
        renderCard(withBalances({ rows }))
        await expandBalance()
        expect(screen.getByTestId('projection-row-cardDetail:3:payment')).toBeInTheDocument()
        expect(screen.queryByTestId('projection-row-cardDetail:3:installments')).not.toBeInTheDocument()
        expect(screen.queryByTestId('projection-row-cardDetail:3:remaining')).not.toBeInTheDocument()
      })

      it('shows the card-currency amount in the tooltip only when it differs', async () => {
        const rows = RESULT.accountBalances.rows.map((r) =>
          r.card ? { ...r, currency: 'USD', card: { ...r.card, payment: [440, 0, 165], paymentPrimary: [400, 0, 150] } } : r)
        renderCard(withBalances({ rows }))
        await expandBalance()
        expect(detailCells('payment')[2].getAttribute('title')).toMatch(/440/)
      })

      it('has no tooltip when the card is in the primary currency', async () => {
        renderCard(makeProjection())
        await expandBalance()
        expect(detailCells('payment')[2]).not.toHaveAttribute('title')
      })

      it('is explained in the legend', () => {
        renderCard(makeProjection())
        expect(screen.getByTestId('projection-legend')).toHaveTextContent('Under each card: its monthly payment')
      })
    })

    it('labels cards with a tag and the unassigned row as Unassigned', async () => {
      renderCard(makeProjection())
      await expandBalance()
      expect(within(screen.getByTestId('projection-row-account:3')).getByTestId('account-card-tag')).toHaveTextContent('card')
      expect(within(screen.getByTestId('projection-row-account:1')).queryByTestId('account-card-tag')).not.toBeInTheDocument()
      expect(screen.getByTestId('projection-row-account:unassigned')).toHaveTextContent('Unassigned')
    })

    it('paints negative asset balances red but not cards', async () => {
      renderCard(makeProjection())
      await expandBalance()
      expect(cells('1')[4]).toHaveStyle({ color: '#f28b82' }) // Jan 27: -200
      expect(cells('1')[4]).toHaveAttribute('data-negative', 'true')
      expect(cells('1')[3]).not.toHaveStyle({ color: '#f28b82' })
      expect(cells('3')[2].textContent).toMatch(/400/) // Visa pending: -400
      expect(cells('3')[2]).not.toHaveStyle({ color: '#f28b82' })
      expect(cells('3')[2]).not.toHaveAttribute('data-negative')
    })

    it('shows the account-currency amount in the cell tooltip only when it differs', async () => {
      renderCard(makeProjection())
      await expandBalance()
      expect(cells('2')[2].getAttribute('title')).toMatch(/500/)
      expect(cells('2')[2].getAttribute('title')).toMatch(/\$|US/)
      expect(cells('1')[2]).not.toHaveAttribute('title')
    })

    it('shows today and minimum in the row label tooltip', async () => {
      renderCard(makeProjection())
      await expandBalance()
      const checking = within(screen.getByTestId('projection-row-account:1')).getByRole('rowheader')
      expect(checking.getAttribute('title')).toMatch(/Today: .*1,000/)
      expect(checking.getAttribute('title')).toMatch(/Minimum: .*200.* on 2027-01-20/)
      const usd = within(screen.getByTestId('projection-row-account:2')).getByRole('rowheader')
      expect(usd.getAttribute('title')).toMatch(/Today: .*500/)
      expect(usd.getAttribute('title')).not.toMatch(/Minimum/)
    })

    it('shows a warning chip with the months that do not match, and nothing when they match', () => {
      const { unmount } = renderCard(makeProjection())
      expect(screen.queryByTestId('account-balances-mismatch')).not.toBeInTheDocument()
      unmount()
      renderCard(withBalances({ check: [0, 5, 0] }))
      const chip = screen.getByTestId('account-balances-mismatch')
      expect(chip).toHaveTextContent('Account breakdown does not match the balance in: Dec 26')
      expect(chip).not.toHaveTextContent('Jan 27')
    })

    it('toggles the projected transfers table, closed by default', async () => {
      const user = userEvent.setup()
      renderCard(makeProjection())
      expect(screen.queryByTestId('account-transfers')).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: /Projected transfers/ }))
      const table = screen.getByTestId('account-transfers')
      expect(table).toHaveTextContent('Card payments')
      expect(table).toHaveTextContent('Checking → Visa')
      expect(table).toHaveTextContent('Allocation')
      expect(table).toHaveTextContent('Dollar savings → Checking')
      await user.click(screen.getByRole('button', { name: /Projected transfers/ }))
      expect(screen.queryByTestId('account-transfers')).not.toBeInTheDocument()
    })

    it('groups routes by reason in order and shows one cell per month with the day', async () => {
      const user = userEvent.setup()
      renderCard(makeProjection())
      await user.click(screen.getByRole('button', { name: /Projected transfers/ }))
      const table = screen.getByTestId('account-transfers')
      const groups = within(table).getAllByTestId(/^transfers-group-/).map((g) => g.textContent)
      expect(groups).toEqual(['Card payments', 'Allocation'])
      const card = screen.getByTestId('transfers-route-cardPayment-1>3')
      const cells = within(card).getAllByRole('cell')
      expect(cells).toHaveLength(3)
      expect(cells[0]).toHaveTextContent('–')
      expect(cells[1].textContent).toMatch(/400.* · 05$/)
      expect(cells[2]).toHaveTextContent('–')
      const alloc = within(screen.getByTestId('transfers-route-allocation-2>1')).getAllByRole('cell')
      expect(alloc[2].textContent).toMatch(/200.* · 20$/)
    })

    it('sums several transfers of a route in a month, with +N and a tooltip', async () => {
      const user = userEvent.setup()
      const base = RESULT.accountBalances!
      const result = {
        ...RESULT,
        accountBalances: {
          ...base,
          transfers: [
            { date: '2026-12-05', fromId: '1', toId: '3', amountPrimary: 100, reason: 'fund' as const },
            { date: '2026-12-19', fromId: '1', toId: '3', amountPrimary: 50, reason: 'fund' as const },
            { date: '2026-12-26', fromId: '1', toId: '3', amountPrimary: 25, reason: 'fund' as const },
          ],
        },
      }
      renderCard(makeProjection({ result }))
      await user.click(screen.getByRole('button', { name: /Projected transfers/ }))
      const groups = screen.getAllByTestId(/^transfers-group-/).map((g) => g.textContent)
      expect(groups).toEqual(['To fund'])
      const cell = within(screen.getByTestId('transfers-route-fund-1>3')).getAllByTestId('transfers-cell')[0]
      expect(cell.textContent).toMatch(/175.* · 05 \+2$/)
      const title = cell.getAttribute('title')!
      expect(title).toContain('2026-12-05')
      expect(title).toContain('2026-12-19')
      expect(title).toContain('2026-12-26')
      expect(title).toMatch(/50/)
    })

    it('hides the transfers toggle when there are none', () => {
      renderCard(withBalances({ transfers: [] }))
      expect(screen.queryByRole('button', { name: /Projected transfers/ })).not.toBeInTheDocument()
    })

    it('explains the Balance expansion in the legend', () => {
      renderCard(makeProjection())
      expect(screen.getByTestId('projection-legend')).toHaveTextContent(
        "Balance: expand to see each account's end-of-month balance (cards included; sum = Balance)",
      )
    })
  })

  describe('milestones list', () => {
    const block = () => screen.getByTestId('projection-milestones')
    const row = (label: string) =>
      within(block()).getAllByTestId('projection-milestone').find((r) => r.textContent?.startsWith(label))!
    const value = (label: string) => within(row(label)).getByTestId('projection-milestone-value')

    it('renders a titled list with one row per item', () => {
      renderCard(makeProjection())
      expect(block()).toHaveTextContent('Milestones')
      expect(within(block()).getAllByTestId('projection-milestone')).toHaveLength(5)
      expect(value('Car loan')).toHaveTextContent(/^Dec 26$/)
      expect(value('Cash ≥ 0 from')).toHaveTextContent(/^Dec 26$/)
      expect(value('Worst cash before income').textContent).toMatch(/20.* \(Dec 26\)$/)
      expect(value('Avg surplus after debts').textContent).toMatch(/^\+.*350.*\/mo \(2 mo\)$/)
    })

    it('shows beyond-horizon debts with the last month', () => {
      renderCard(makeProjection())
      expect(value('Mortgage')).toHaveTextContent('beyond Jan 27')
    })

    it('shows the null cases in red where applicable', () => {
      const result = {
        ...RESULT,
        milestones: { ...RESULT.milestones, cashPositiveFrom: null, savings: null },
      }
      renderCard(makeProjection({ result }))
      expect(value('Cash ≥ 0 from')).toHaveTextContent('not within horizon')
      expect(value('Avg surplus after debts')).toHaveTextContent('no debt-free months in horizon')
      expect(value('Cash ≥ 0 from').style.color).toBe('rgb(242, 139, 130)')
      expect(value('Worst cash before income').style.color).toBe('rgb(242, 139, 130)')
      expect(value('Car loan').style.color).not.toBe('rgb(242, 139, 130)')
    })

    it('keeps a positive worst cash uncoloured', () => {
      const result = { ...RESULT, milestones: { ...RESULT.milestones, worstCash: { value: 100, month: '2026-11' } } }
      renderCard(makeProjection({ result }))
      expect(value('Worst cash before income').style.color).not.toBe('rgb(242, 139, 130)')
    })

    it('is hidden when milestones is missing', () => {
      const rest: Partial<typeof RESULT> = { ...RESULT }
      delete rest.milestones
      renderCard(makeProjection({ result: rest as typeof RESULT }))
      expect(screen.queryByTestId('projection-milestones')).not.toBeInTheDocument()
    })
  })

  describe('scenario selector', () => {
    const SCENARIOS = [
      { id: 'a', name: 'Alpha', basedOn: 'base', createdAt: '', updatedAt: '' },
      { id: 'b', name: 'Beta', basedOn: 'a', createdAt: '', updatedAt: '' },
    ]

    it('lists Base plus the scenarios and selects the active one', () => {
      renderCard(makeProjection({ scenarios: SCENARIOS, scenario: 'b' }))
      const select = screen.getByRole('combobox', { name: 'Scenario' })
      expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Base', 'Alpha', 'Beta'])
      expect(select).toHaveValue('b')
    })

    it('calls setScenario when the selection changes', async () => {
      const projection = makeProjection({ scenarios: SCENARIOS })
      renderCard(projection)
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Scenario' }), 'a')
      expect(projection.setScenario).toHaveBeenCalledWith('a')
    })

    it('shows no scenario line for Base', () => {
      renderCard(makeProjection({ scenarios: SCENARIOS }))
      expect(screen.queryByTestId('projection-scenario')).not.toBeInTheDocument()
    })

    it('shows the scenario name, origin and number of changes', () => {
      renderCard(
        makeProjection({
          scenarios: SCENARIOS,
          scenario: 'b',
          scenarioInfo: { name: 'Beta', basedOn: 'Alpha', changes: 4 },
        }),
      )
      expect(screen.getByTestId('projection-scenario')).toHaveTextContent('Scenario: Beta · based on Alpha · 4 changes')
    })

    it('puts the scenario id in the export', async () => {
      const { exportProjectionCSV } = await import('../../../lib/projection-csv')
      renderCard(makeProjection({ scenarios: SCENARIOS, scenario: 'b' }))
      await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }))
      expect(exportProjectionCSV).toHaveBeenCalledWith(RESULT, expect.anything(), 'b')
    })
  })

  describe('Other outflows / Other income breakdown', () => {
    it('shows a collapsed toggle on rows with a breakdown and none on rows without', () => {
      renderCard(makeProjection({ result: RESULT_WITH_OTHER }))
      const toggle = screen.getByRole('button', { name: 'Expand Other outflows' })
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('button', { name: /Show transactions of/ })).not.toBeInTheDocument()
      const renta = screen.getByTestId('projection-row-payments:m100')
      expect(within(renta).queryByRole('button')).not.toBeInTheDocument()
    })

    it('expands into category sub-rows with values only in Actual', async () => {
      renderCard(makeProjection({ result: RESULT_WITH_OTHER }))
      await userEvent.click(screen.getByRole('button', { name: 'Expand Other outflows' }))
      const gifts = screen.getByTestId('projection-row-other:payments:other-outflows:Gifts')
      expect(gifts).toHaveTextContent('↳ Gifts')
      expect(within(gifts).getByTestId('projection-actual-cell')).toHaveTextContent('75')
      expect(within(gifts).getByTestId('projection-plan-cell')).toBeEmptyDOMElement()
      const cells = within(gifts).getAllByRole('cell')
      expect(cells).toHaveLength(5)
      expect(cells[0]).toBeEmptyDOMElement()
      expect(cells.slice(2).every((c) => c.textContent === '')).toBe(true)
      expect(screen.getByTestId('projection-row-other:payments:other-outflows:Uncategorized')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Collapse Other outflows' }))
      expect(screen.queryByTestId('projection-row-other:payments:other-outflows:Gifts')).not.toBeInTheDocument()
    })

    it('opens a drawer with the category transactions and Firefly links, and closes it', async () => {
      renderCard(makeProjection({ result: RESULT_WITH_OTHER }))
      await userEvent.click(screen.getByRole('button', { name: 'Expand Other outflows' }))
      await userEvent.click(screen.getByRole('button', { name: 'Show transactions of Gifts' }))
      expect(screen.getByRole('heading', { name: 'Other outflows · Gifts · Nov 26' })).toBeInTheDocument()
      const txs = screen.getAllByTestId('other-breakdown-transaction')
      expect(txs).toHaveLength(2)
      expect(txs[0]).toHaveTextContent('Birthday present')
      expect(txs[0]).toHaveTextContent('Checking')
      expect(txs[1]).toHaveTextContent('Flowers abroad')
      expect(txs[1]).toHaveTextContent('Dollar savings')
      expect(txs[1]).toHaveTextContent('27.50')
      expect(txs[1]).toHaveTextContent('€25.00')
      const links = within(screen.getByTestId('drawer-panel')).getAllByRole('link', { name: 'Open transaction in Firefly III' })
      expect(links.map((l) => l.getAttribute('href'))).toEqual([
        'https://ff.example.com/transactions/show/g1',
        'https://ff.example.com/transactions/show/g2',
      ])
      expect(within(screen.getByTestId('drawer-panel')).getByText('€75.00')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Close drawer' }))
      fireEvent.transitionEnd(screen.getByTestId('drawer-panel'))
      expect(screen.queryByTestId('drawer-panel')).not.toBeInTheDocument()
    })

    it('closes the drawer with Escape and works for Other income', async () => {
      renderCard(makeProjection({ result: RESULT_WITH_OTHER }))
      await userEvent.click(screen.getByRole('button', { name: 'Expand Income' }))
      await userEvent.click(screen.getByRole('button', { name: 'Expand Other income' }))
      await userEvent.click(screen.getByRole('button', { name: 'Show transactions of Refunds' }))
      expect(screen.getByRole('heading', { name: 'Other income · Refunds · Nov 26' })).toBeInTheDocument()
      await userEvent.keyboard('{Escape}')
      fireEvent.transitionEnd(screen.getByTestId('drawer-panel'))
      expect(screen.queryByTestId('drawer-panel')).not.toBeInTheDocument()
    })
  })
  describe('budget groups (engine 0.19.0)', () => {
    const openVariable = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Expand Variable spending' }))
    }

    it('draws the group folded by default, with its tag, plan, actual and pending in the group row', async () => {
      renderCard(makeProjection({ result: resultWithBudget() }))
      await openVariable()
      const row = screen.getByTestId('projection-row-variable:budget:7')
      expect(row).toHaveTextContent('Clothing')
      expect(within(row).getByTestId('budget-group-tag')).toHaveTextContent('presupuesto')
      const toggle = within(row).getByRole('button', { name: 'Expand Clothing' })
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      const cells = within(row).getAllByRole('cell')
      expect(cells[0]).toHaveTextContent(/218\.05/)
      expect(cells[1]).toHaveTextContent(/188\.05/)
      expect(cells[2]).toHaveTextContent(/30\.00/)
      expect(screen.queryByTestId('projection-row-variable:budget:7:budget:7:Shirts')).not.toBeInTheDocument()
      expect(screen.queryByText('↳ Shirts')).not.toBeInTheDocument()
    })

    it('unfolds the member rows with their actual, no plan and dashes where it does not apply', async () => {
      renderCard(makeProjection({ result: resultWithBudget() }))
      await openVariable()
      await userEvent.click(screen.getByRole('button', { name: 'Expand Clothing' }))
      expect(screen.getByRole('button', { name: 'Collapse Clothing' })).toHaveAttribute('aria-expanded', 'true')
      const shirts = screen.getByText('↳ Shirts').closest('tr')!
      const cells = within(shirts).getAllByRole('cell')
      expect(cells[0]).toHaveTextContent('—')
      expect(cells[1]).toHaveTextContent(/120\.50/)
      expect(cells[2]).toHaveTextContent('–')
      expect(within(screen.getByText('↳ Shoes').closest('tr')!).getAllByRole('cell')[1]).toHaveTextContent(/67\.55/)
      await userEvent.click(screen.getByRole('button', { name: 'Collapse Clothing' }))
      expect(screen.queryByText('↳ Shirts')).not.toBeInTheDocument()
    })

    it('shows the rollover note only when it is not 0', async () => {
      const { unmount } = renderCard(makeProjection({ result: resultWithBudget(18.05) }))
      await openVariable()
      expect(screen.getByTestId('budget-group-rollover')).toHaveTextContent(/incluye .*18\.05.* de rollover/)
      unmount()
      renderCard(makeProjection({ result: resultWithBudget(0) }))
      await openVariable()
      expect(screen.queryByTestId('budget-group-rollover')).not.toBeInTheDocument()
    })

    it('draws groups without members and an override group without budgets loaded, with no toggle and no crash', async () => {
      const base = resultWithBudget()
      const bare = (id: string, label: string, budgetId: string, plan: number, actual: number | undefined, children?: never[]) => ({
        id,
        label,
        kind: 'budgetGroup' as const,
        budget: { id: budgetId, name: label, autoType: null, rollover: null },
        values: [plan, plan, plan],
        cells: [null, null, null],
        plan,
        ...(actual === undefined ? {} : { actual }),
        ...(children ? { children } : {}),
      })
      const result = {
        ...base,
        variable: {
          ...base.variable,
          rows: [bare('budget:9', 'Viajes', '9', 0, 85), bare('budget:10', 'Ocio', '10', 40, 5, []), bare('budget-name:Cenas', 'Cenas', '', 60, undefined)],
        },
      } as typeof RESULT
      renderCard(makeProjection({ result }))
      await openVariable()
      for (const name of ['Viajes', 'Ocio', 'Cenas']) {
        const row = screen.getByText(name).closest('tr')!
        expect(within(row).getByTestId('budget-group-tag')).toBeInTheDocument()
        expect(within(row).queryByRole('button')).not.toBeInTheDocument()
      }
      expect(within(screen.getByTestId('projection-row-variable:budget:9')).getAllByRole('cell')[1]).toHaveTextContent(/85\.00/)
      expect(within(screen.getByTestId('projection-row-variable:budget-name:Cenas')).getAllByRole('cell')[0]).toHaveTextContent(/60\.00/)
      expect(screen.queryByText(/↳/)).not.toBeInTheDocument()
    })

    it('a section without groups looks as before (no tag, no toggle on plain rows)', async () => {
      renderCard(makeProjection())
      await openVariable()
      expect(screen.queryByTestId('budget-group-tag')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Expand Food' })).not.toBeInTheDocument()
      expect(screen.getByTestId('projection-row-variable:Food')).toBeInTheDocument()
    })

    it('shows the new budget warnings in Spanish under "To check"', async () => {
      const result = {
        ...RESULT,
        warnings: [
          { code: 'budgetWithoutLimit', month: '2026-12', budget: 'Clothing', message: 'en' },
          { code: 'memberWithoutBudget', month: '2026-11', category: 'Shoes', budget: 'Clothing', count: 2, message: 'en2' },
          { code: 'unknownBudget', itemId: 'ov-2', budget: 'Nada', message: 'en3' },
          { code: 'memberAmbiguous', category: 'Ropa', budget: 'Compras', count: 1, total: 7, message: 'en4' },
          { code: 'memberByVotesOnly', category: 'Shoes', budget: 'Clothing', message: 'en5' },
          { code: 'inactiveBudget', month: '2026-11', category: 'Ocio', budget: 'Viejo', count: 3, message: 'en6' },
        ],
      } as typeof RESULT
      renderCard(makeProjection({ result }))
      await userEvent.click(screen.getByTestId('projection-warnings-toggle'))
      expect(screen.getByTestId('projection-warning-budgetWithoutLimit')).toHaveTextContent('El presupuesto Clothing no tiene límite ni auto-presupuesto mensual en Dec 26: su plan es 0')
      expect(screen.getByTestId('projection-warning-memberWithoutBudget')).toHaveTextContent('2 movimiento(s) de Shoes este mes no tienen presupuesto: se cuentan en Clothing')
      expect(screen.getByTestId('projection-warning-unknownBudget')).toHaveTextContent('El ajuste ov-2 nombra el presupuesto Nada')
      expect(screen.getByTestId('projection-warning-memberAmbiguous')).toHaveTextContent('Ropa: 1 de 7 movimientos con Compras; no se agrupa')
      expect(screen.getByTestId('projection-warning-memberByVotesOnly')).toHaveTextContent('Shoes entró en el grupo Clothing solo por sus movimientos')
      expect(screen.getByTestId('projection-warning-inactiveBudget')).toHaveTextContent('3 movimiento(s) de Ocio este mes llevan el presupuesto Viejo')
    })
  })
})
