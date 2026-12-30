import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ProjectionResult, Warning } from 'firefly-cashflow-engine'
import { useBreakpoint } from '../../../hooks/useBreakpoint'
import { warningsCount, warningsSummary } from '../../../lib/projection-warnings'
import { makeProjection, renderCard } from './helpers'
import { RESULT } from './fixtures'

vi.mock('../../../hooks/useBreakpoint', () => ({ useBreakpoint: vi.fn(() => 'desktop') }))
vi.mock('../../../api/categories', () => ({ fetchCategories: vi.fn(async () => []) }))

const balances = RESULT.accountBalances!
const WITH_SCHEDULED: ProjectionResult = {
  ...RESULT,
  accountBalances: {
    ...balances,
    transfers: [...balances.transfers, { date: '2026-12-10', fromId: '1', toId: '2', amountPrimary: 75, reason: 'scheduled', itemId: 't1' }],
  },
}

const short: Warning = { code: 'transferShort', month: '2026-12', itemId: 't1', accountId: '1', date: '2026-12-10', amount: 25, message: 'Transfer "Rainy day" is short' }
const overdue: Warning = { code: 'overdueTransfer', month: '2026-11', itemId: 't2', message: 'Transfer "Old one" is overdue' }
const invalid: Warning = { code: 'invalidTransfer', itemId: 't3', accountId: '9', message: 'Transfer "Broken" is ignored' }

/** No derived shortfall nor below-zero runs, so only the given warnings show. */
const quiet = (warnings: Warning[]): ProjectionResult => ({
  ...RESULT,
  warnings,
  cashBeforeIncome: { value: [1, 2, 3], date: [null, null, null] },
  minBeforeIncome: { ...RESULT.minBeforeIncome, value: [1, 2, 3] },
})

beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

describe('scheduled transfers', () => {
  it('lists them first in the desktop table', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection({ result: WITH_SCHEDULED }))
    await user.click(screen.getByRole('button', { name: /Projected transfers/ }))
    const groups = screen.getAllByTestId(/^transfers-group-/).map((g) => g.textContent)
    expect(groups).toEqual(['Scheduled', 'Card payments', 'Allocation'])
    const route = screen.getByTestId('transfers-route-scheduled-1>2')
    expect(route).toHaveTextContent('Checking → Dollar savings')
    expect(within(route).getByTestId('transfers-cell').textContent).toMatch(/75.* · 10$/)
  })

  it('lists them in the mobile list of the month', async () => {
    vi.mocked(useBreakpoint).mockReturnValue('mobile')
    const user = userEvent.setup()
    renderCard(makeProjection({ result: WITH_SCHEDULED }))
    await user.click(screen.getByRole('button', { name: /Projected transfers/ }))
    await user.click(screen.getAllByTestId('projection-month-chip')[1])
    const groups = screen.getAllByTestId(/^transfers-group-/)
    expect(groups.map((g) => g.firstElementChild!.textContent)).toEqual(['Scheduled', 'Card payments'])
    expect(screen.getByTestId('transfers-route-scheduled-1>2')).toHaveTextContent('2026-12-10')
  })

  it('shows no Scheduled group nor transfer warnings without them', async () => {
    const user = userEvent.setup()
    renderCard(makeProjection())
    await user.click(screen.getByRole('button', { name: /Projected transfers/ }))
    expect(screen.queryByTestId('transfers-group-scheduled')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('projection-warnings-toggle'))
    expect(screen.queryByTestId('projection-warning-transferShort')).not.toBeInTheDocument()
  })

  it.each(['desktop', 'mobile'] as const)('groups the transfer warnings (%s)', async (breakpoint) => {
    vi.mocked(useBreakpoint).mockReturnValue(breakpoint)
    const user = userEvent.setup()
    renderCard(makeProjection({ result: quiet([short, overdue, invalid]) }))
    if (breakpoint === 'desktop') {
      const toggle = screen.getByTestId('projection-warnings-toggle')
      expect(toggle).toHaveTextContent('Warnings: 1 cash shortfall · 2 to check')
      await user.click(toggle)
    } else {
      await user.click(screen.getByText(/^Warnings ·/))
    }
    const cash = screen.getByTestId('projection-warnings-cash')
    const row = within(cash).getByTestId('projection-warning-transferShort')
    expect(row).toHaveTextContent('Dec 26')
    expect(row).toHaveTextContent(/-€25/)
    expect(row).toHaveTextContent(short.message)
    const check = screen.getByTestId('projection-warnings-check')
    expect(check).toHaveTextContent(overdue.message)
    expect(check).toHaveTextContent(invalid.message)
    expect(check).not.toHaveTextContent(short.message)
  })

  it('counts a short transfer next to the shortfall runs without changing them', () => {
    const result = { ...RESULT, warnings: [...RESULT.warnings, short] }
    expect(warningsCount(result)).toBe(warningsCount(RESULT) + 1)
    expect(warningsSummary(result)).toContain('2 cash shortfalls')
  })
})
