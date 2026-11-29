import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { DashboardPage } from '../DashboardPage'
import { useBreakpoint } from '../../hooks/useBreakpoint'

vi.mock('../../hooks/useConfig', () => ({
  useConfig: () => ({
    config: { baseUrl: 'https://firefly.example.com', apiToken: 'token' },
    isConfigured: true,
    saveConfig: vi.fn(),
    clearConfig: vi.fn(),
  }),
}))

vi.mock('../../hooks/useBreakpoint', () => ({
  useBreakpoint: vi.fn(() => 'desktop'),
}))

vi.mock('../../api/accounts', () => ({
  fetchAssetAccounts: vi.fn().mockResolvedValue([]),
  fetchAssetAndLiabilityAccountBalances: vi.fn().mockResolvedValue([]),
}))

vi.mock('../../api/currencies', () => ({
  fetchCurrencies: vi.fn().mockResolvedValue([]),
  findPrimary: vi.fn().mockReturnValue(undefined),
  findEnabledSecondaries: vi.fn().mockReturnValue([]),
}))

vi.mock('../../api/exchangeRates', () => ({
  fetchLatestExchangeRate: vi.fn().mockResolvedValue(null),
}))

vi.mock('../../api/categories', () => ({
  fetchCategories: vi.fn().mockResolvedValue([]),
}))

vi.mock('../../api/budgets', () => ({
  fetchBudgets: vi.fn().mockResolvedValue([]),
  fetchBudgetLimits: vi.fn().mockResolvedValue([]),
}))

vi.mock('../../api/tags', () => ({
  fetchTags: vi.fn().mockResolvedValue([]),
}))

vi.mock('../../api/insights', () => ({
  fetchInsightExpenseByCategory: vi.fn().mockResolvedValue([]),
  fetchInsightExpenseByBudget: vi.fn().mockResolvedValue([]),
  fetchInsightExpenseByTag: vi.fn().mockResolvedValue([]),
  fetchInsightExpenseByExpenseAccount: vi.fn().mockResolvedValue([]),
  fetchInsightExpenseByAssetAccount: vi.fn().mockResolvedValue([]),
}))

vi.mock('../../api/transactions', () => ({
  fetchTransactionsByGroup: vi.fn().mockResolvedValue({
    transactions: [],
    pagination: { total: 0, count: 0, perPage: 50, currentPage: 1, totalPages: 1 },
  }),
}))

vi.mock('../../lib/csv-export', () => ({
  exportBreakdownCSV: vi.fn(),
}))

vi.mock('../../lib/chart-export', () => ({
  exportChartAsPNG: vi.fn(),
}))

vi.mock('../../hooks/useStableToday', () => ({
  useStableToday: vi.fn(() => new Date('2026-04-15')),
}))

vi.mock('../../hooks/useForecastConfig', () => ({
  useForecastConfig: vi.fn(() => ({
    config: { historyMonths: 3, model: 'weighted' },
    status: 'success',
    source: 'default',
    updateConfig: vi.fn(),
    retryRemote: vi.fn(),
  })),
}))

vi.mock('../../hooks/useProjection', () => ({
  useProjection: vi.fn(() => ({
    status: 'loading',
    error: null,
    result: null,
    data: null,
    config: {
      version: 1,
      horizonMonths: 12,
      historyMonths: 6,
      excludedCategories: [],
      subscriptionOnlyCategories: [],
      excludedAccountIds: [],
      debtLinks: [],
      fxOverrides: {},
      rangeMode: 'mid',
    },
    isFetching: true,
    horizonMonths: 12,
    setHorizonMonths: vi.fn(),
    rangeMode: 'mid',
    setRangeMode: vi.fn(),
    scenario: 'base',
    setScenario: vi.fn(),
    scenarios: [],
    scenarioInfo: null,
    saveConfig: vi.fn(),
    retry: vi.fn(),
  })),
}))

vi.mock('../../hooks/useForecast', () => ({
  useForecast: vi.fn(() => ({
    status: 'loading',
    currency: null,
    total: null,
    mtdSpent: null,
    variableForecast: null,
    billsForecast: null,
    breakdown: {
      daysInMonth: 0,
      daysElapsed: 0,
      daysRemaining: 0,
      weightedAvgDaily: null,
      historyMonthsUsed: 0,
      pendingBills: [],
    },
  })),
}))

function renderPage(initialEntries = ['/']) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <QueryClientProvider client={client}>
        <DashboardPage />
      </QueryClientProvider>
    </MemoryRouter>
  )
}

describe('DashboardPage', () => {
  it('renders the page title', () => {
    renderPage()
    expect(screen.getByText('Cost Explorer')).toBeInTheDocument()
  })

  it('renders the filter bar', () => {
    renderPage()
    expect(screen.getByText('Filters:')).toBeInTheDocument()
  })

  it('renders the Spending Trend chart card', () => {
    renderPage()
    expect(screen.getByText('Spending Trend')).toBeInTheDocument()
  })

  it('renders the breakdown table card', () => {
    renderPage()
    expect(screen.getByText('Category Breakdown')).toBeInTheDocument()
  })

  it('renders the Export CSV buttons (breakdown table and projection card)', () => {
    renderPage()
    expect(screen.getAllByRole('button', { name: /export csv/i })).toHaveLength(2)
  })

  it('renders the Cash flow projection card after the breakdown table', () => {
    renderPage()
    const breakdown = screen.getByText('Category Breakdown')
    const projection = screen.getByText('Cash flow projection')
    expect(breakdown.compareDocumentPosition(projection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('renders the chart menu button', () => {
    renderPage()
    expect(screen.getByRole('button', { name: /chart menu/i })).toBeInTheDocument()
  })

  it('shows error banner when insight query fails', async () => {
    const { fetchInsightExpenseByCategory } = await import('../../api/insights')
    vi.mocked(fetchInsightExpenseByCategory).mockRejectedValueOnce(new Error('Network error'))
    renderPage()
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
    expect(screen.getByText(/Network error/i)).toBeInTheDocument()
  })

  it('shows Retry button in error banner and clicking it triggers a refetch', async () => {
    const { fetchInsightExpenseByCategory } = await import('../../api/insights')
    vi.mocked(fetchInsightExpenseByCategory).mockRejectedValue(new Error('Network error'))
    renderPage()
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()

    const callsBefore = vi.mocked(fetchInsightExpenseByCategory).mock.calls.length
    await userEvent.click(screen.getByRole('button', { name: /retry/i }))
    await waitFor(() => {
      expect(vi.mocked(fetchInsightExpenseByCategory).mock.calls.length).toBeGreaterThan(callsBefore)
    })
  })
})

describe('DashboardPage — responsive main padding', () => {
  function renderPage() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { container } = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>
    )
    return container.querySelector('main') as HTMLElement
  }

  it('main has padding 24px on desktop', () => {
    vi.mocked(useBreakpoint).mockReturnValue('desktop')
    expect(renderPage()).toHaveStyle({ padding: '24px' })
  })

  it('main has padding 20px on tablet', () => {
    vi.mocked(useBreakpoint).mockReturnValue('tablet')
    expect(renderPage()).toHaveStyle({ padding: '20px' })
  })

  it('main has padding 16px on mobile', () => {
    vi.mocked(useBreakpoint).mockReturnValue('mobile')
    expect(renderPage()).toHaveStyle({ padding: '16px' })
  })
})
