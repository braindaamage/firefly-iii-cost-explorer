import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AccountBalancePanel } from '../AccountBalancePanel'
import { useBreakpoint } from '../../../hooks/useBreakpoint'
import type { Account } from '../../../api/accounts'
import type { NetWorthResult } from '../../../hooks/computeNetWorth'

vi.mock('../../../hooks/useBreakpoint', () => ({
  useBreakpoint: vi.fn(() => 'desktop'),
}))

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: '1',
    name: 'Checking',
    active: true,
    type: 'asset',
    accountRole: 'defaultAsset',
    currentBalance: 1000,
    currencyCode: 'EUR',
    currencySymbol: '€',
    currencyDecimalPlaces: 2,
    pcCurrentBalance: 1000,
    primaryCurrencyCode: 'EUR',
    primaryCurrencySymbol: '€',
    primaryCurrencyDecimalPlaces: 2,
    ...overrides,
  }
}

const LOADING: NetWorthResult = {
  status: 'loading',
  primaryTotal: null,
  primaryCurrency: null,
  secondaries: [],
  excludedAccounts: [],
  fallbackPerCurrency: [],
  netByCurrency: [],
}

const ERROR: NetWorthResult = {
  status: 'error',
  primaryTotal: null,
  primaryCurrency: null,
  secondaries: [],
  excludedAccounts: [],
  fallbackPerCurrency: [],
  netByCurrency: [],
}

const OK: NetWorthResult = {
  status: 'ok',
  primaryTotal: 8845.67,
  primaryCurrency: { code: 'EUR', symbol: '€', decimalPlaces: 2 },
  secondaries: [
    { currencyCode: 'USD', currencySymbol: '$', currencyDecimalPlaces: 2, value: 9500.0, rateDate: '2024-03-15' },
  ],
  excludedAccounts: [],
  fallbackPerCurrency: [],
  netByCurrency: [
    { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 8845.67 },
  ],
}

const OK_TWO_SECONDARIES: NetWorthResult = {
  status: 'ok',
  primaryTotal: 5000,
  primaryCurrency: { code: 'EUR', symbol: '€', decimalPlaces: 2 },
  secondaries: [
    { currencyCode: 'USD', currencySymbol: '$', currencyDecimalPlaces: 2, value: 5500, rateDate: '2024-03-15' },
    { currencyCode: 'CLP', currencySymbol: 'CLP', currencyDecimalPlaces: 0, value: 4800000, rateDate: '2024-03-15' },
  ],
  excludedAccounts: [],
  fallbackPerCurrency: [],
  netByCurrency: [
    { currencyCode: 'CLP', symbol: 'CLP', decimalPlaces: 0, total: 4000000 },
    { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 5000 },
  ],
}

const OK_CLP_PRIMARY: NetWorthResult = {
  status: 'ok',
  primaryTotal: 500000,
  primaryCurrency: { code: 'CLP', symbol: 'CLP', decimalPlaces: 0 },
  secondaries: [],
  excludedAccounts: [],
  fallbackPerCurrency: [],
  netByCurrency: [
    { currencyCode: 'CLP', symbol: 'CLP', decimalPlaces: 0, total: 500000 },
  ],
}

const PARTIAL: NetWorthResult = {
  status: 'partial',
  primaryTotal: 6000,
  primaryCurrency: { code: 'EUR', symbol: '€', decimalPlaces: 2 },
  secondaries: [],
  excludedAccounts: [
    { id: '2', name: 'Old Account', currencyCode: 'USD' },
    { id: '3', name: 'CLP Account', currencyCode: 'CLP' },
  ],
  fallbackPerCurrency: [],
  netByCurrency: [
    { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 6000 },
  ],
}

const PARTIAL_SECONDARY_SOME: NetWorthResult = {
  status: 'partialSecondary',
  primaryTotal: 5000,
  primaryCurrency: { code: 'EUR', symbol: '€', decimalPlaces: 2 },
  secondaries: [
    { currencyCode: 'USD', currencySymbol: '$', currencyDecimalPlaces: 2, value: 5500, rateDate: '2024-03-15' },
    { currencyCode: 'CLP', currencySymbol: 'CLP', currencyDecimalPlaces: 0, value: null },
  ],
  excludedAccounts: [],
  fallbackPerCurrency: [],
  netByCurrency: [
    { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 5000 },
  ],
}

const PARTIAL_SECONDARY_ALL: NetWorthResult = {
  status: 'partialSecondary',
  primaryTotal: 5000,
  primaryCurrency: { code: 'EUR', symbol: '€', decimalPlaces: 2 },
  secondaries: [
    { currencyCode: 'USD', currencySymbol: '$', currencyDecimalPlaces: 2, value: null },
    { currencyCode: 'CLP', currencySymbol: 'CLP', currencyDecimalPlaces: 0, value: null },
  ],
  excludedAccounts: [],
  fallbackPerCurrency: [],
  netByCurrency: [
    { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 5000 },
  ],
}

const UNAVAILABLE: NetWorthResult = {
  status: 'unavailable',
  primaryTotal: null,
  primaryCurrency: null,
  secondaries: [],
  excludedAccounts: [],
  fallbackPerCurrency: [
    { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 1000 },
    { currencyCode: 'USD', symbol: '$', decimalPlaces: 2, total: 500 },
  ],
  netByCurrency: [
    { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 1000 },
    { currencyCode: 'USD', symbol: '$', decimalPlaces: 2, total: 500 },
  ],
}

const UNAVAILABLE_CLP: NetWorthResult = {
  status: 'unavailable',
  primaryTotal: null,
  primaryCurrency: null,
  secondaries: [],
  excludedAccounts: [],
  fallbackPerCurrency: [
    { currencyCode: 'CLP', symbol: 'CLP', decimalPlaces: 0, total: 6609492 },
  ],
  netByCurrency: [
    { currencyCode: 'CLP', symbol: 'CLP', decimalPlaces: 0, total: 6609492 },
  ],
}

const UNAVAILABLE_NO_FALLBACK: NetWorthResult = {
  status: 'unavailable',
  primaryTotal: null,
  primaryCurrency: null,
  secondaries: [],
  excludedAccounts: [],
  fallbackPerCurrency: [],
  netByCurrency: [],
}

const threeAccounts: Account[] = [
  makeAccount({ id: '1', name: 'Savings', currentBalance: 5000 }),
  makeAccount({ id: '2', name: 'Checking', currentBalance: 3456.78 }),
  makeAccount({ id: '3', name: 'Cash', currentBalance: 388.89 }),
]

const singleAccount: Account[] = [
  makeAccount({ id: '1', name: 'Checking', currentBalance: 1000 }),
]

// ─── Tests — state: loading ───────────────────────────────────────────────────

describe('AccountBalancePanel — state: loading', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('renders loading skeleton when netWorth.status is loading', () => {
    render(<AccountBalancePanel netWorth={LOADING} accounts={[]} />)
    expect(screen.getByLabelText('Loading balances')).toBeInTheDocument()
    expect(screen.queryByText('Net Worth')).not.toBeInTheDocument()
  })

  it('does NOT render account cards in loading state', () => {
    render(<AccountBalancePanel netWorth={LOADING} accounts={threeAccounts} />)
    expect(screen.queryByTestId('account-card')).not.toBeInTheDocument()
  })
})

// ─── Tests — state: error ─────────────────────────────────────────────────────

describe('AccountBalancePanel — state: error', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('renders error state with red error text', () => {
    render(<AccountBalancePanel netWorth={ERROR} accounts={[]} />)
    expect(screen.getByText('Net Worth')).toBeInTheDocument()
    const errorEl = screen.getByTestId('net-worth-error')
    expect(errorEl).toBeInTheDocument()
    expect(errorEl).toHaveStyle({ color: '#f28b82' })
  })
})

// ─── Tests — state: ok ────────────────────────────────────────────────────────

describe('AccountBalancePanel — state: ok', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('renders ok state with primary total and subline conversions', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={[]} />)
    expect(screen.getByTestId('net-worth-primary')).toBeInTheDocument()
    expect(screen.getByTestId('net-worth-subline')).toBeInTheDocument()
    expect(screen.getByTestId('net-worth-secondary-USD')).toBeInTheDocument()
  })

  it('renders Net Worth label', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={[]} />)
    expect(screen.getByText('Net Worth')).toBeInTheDocument()
  })

  it('renders no warning chips in ok state', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={[]} />)
    expect(screen.queryByTestId('warning-chips')).not.toBeInTheDocument()
  })

  it('formats primary total with CLP decimalPlaces 0', () => {
    render(<AccountBalancePanel netWorth={OK_CLP_PRIMARY} accounts={[]} />)
    const primary = screen.getByTestId('net-worth-primary')
    expect(primary).toBeInTheDocument()
    // CLP has no decimal places — no dot followed by 2 digits
    expect(primary.textContent).not.toMatch(/\.\d{2}/)
  })
})

// ─── Tests — state: partial ───────────────────────────────────────────────────

describe('AccountBalancePanel — state: partial', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('renders partial state with excluded accounts chip and tooltip', () => {
    render(<AccountBalancePanel netWorth={PARTIAL} accounts={[]} />)
    const chip = screen.getByTestId('chip-excluded')
    expect(chip).toBeInTheDocument()
    expect(chip).toHaveTextContent('2 cuentas excluidas')
    expect(chip).toHaveAttribute('title', expect.stringContaining('Old Account'))
    expect(chip).toHaveAttribute('title', expect.stringContaining('CLP Account'))
  })

  it('chip title includes currency code of excluded accounts', () => {
    render(<AccountBalancePanel netWorth={PARTIAL} accounts={[]} />)
    expect(screen.getByTestId('chip-excluded')).toHaveAttribute('title', expect.stringContaining('USD'))
  })
})

// ─── Tests — state: partialSecondary ─────────────────────────────────────────

describe('AccountBalancePanel — state: partialSecondary (some missing)', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('renders partialSecondary state with rate missing chips per secondary', () => {
    render(<AccountBalancePanel netWorth={PARTIAL_SECONDARY_SOME} accounts={[]} />)
    expect(screen.getByTestId('chip-rate-missing-CLP')).toBeInTheDocument()
    expect(screen.getByTestId('chip-rate-missing-CLP')).toHaveTextContent('CLP rate missing')
  })

  it('shows only secondaries with values in subline', () => {
    render(<AccountBalancePanel netWorth={PARTIAL_SECONDARY_SOME} accounts={[]} />)
    expect(screen.getByTestId('net-worth-secondary-USD')).toBeInTheDocument()
    expect(screen.queryByTestId('net-worth-secondary-CLP')).not.toBeInTheDocument()
  })
})

describe('AccountBalancePanel — state: partialSecondary (all missing)', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('renders partialSecondary state with global chip when all secondaries fail', () => {
    render(<AccountBalancePanel netWorth={PARTIAL_SECONDARY_ALL} accounts={[]} />)
    expect(screen.getByTestId('chip-all-rates-missing')).toBeInTheDocument()
    expect(screen.getByTestId('chip-all-rates-missing')).toHaveTextContent('No secondary rates available')
  })

  it('renders no subline when all secondaries are missing', () => {
    render(<AccountBalancePanel netWorth={PARTIAL_SECONDARY_ALL} accounts={[]} />)
    expect(screen.queryByTestId('net-worth-subline')).not.toBeInTheDocument()
  })
})

// ─── Tests — state: unavailable ───────────────────────────────────────────────

describe('AccountBalancePanel — state: unavailable', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('renders unavailable state with fallback per-currency and info banner', () => {
    render(<AccountBalancePanel netWorth={UNAVAILABLE} accounts={[]} />)
    expect(screen.getByTestId('net-worth-fallback')).toBeInTheDocument()
    expect(screen.getAllByTestId('net-worth-total')).toHaveLength(2)
    expect(screen.getByTestId('unavailable-banner')).toBeInTheDocument()
  })

  it('renders unavailable banner with link to Firefly docs', () => {
    render(<AccountBalancePanel netWorth={UNAVAILABLE} accounts={[]} />)
    const banner = screen.getByTestId('unavailable-banner')
    expect(banner).toHaveTextContent('Convert to primary currency')
    expect(banner).toHaveTextContent('Ver docs')
    expect(screen.getByRole('link', { name: 'Ver docs' })).toHaveAttribute(
      'href',
      'https://docs.firefly-iii.org/explanation/financial-concepts/exchange-rates/'
    )
  })

  it('renders banner info color #8ab4f8', () => {
    render(<AccountBalancePanel netWorth={UNAVAILABLE} accounts={[]} />)
    expect(screen.getByTestId('unavailable-banner')).toHaveStyle({ color: 'rgb(138, 180, 248)' })
  })

  it('renders nothing in header when fallback is empty', () => {
    render(<AccountBalancePanel netWorth={UNAVAILABLE_NO_FALLBACK} accounts={[]} />)
    expect(screen.queryByTestId('net-worth-fallback')).not.toBeInTheDocument()
  })

  it('renders account cards below header in unavailable state', () => {
    render(<AccountBalancePanel netWorth={UNAVAILABLE} accounts={threeAccounts} />)
    expect(screen.getByTestId('unavailable-banner')).toBeInTheDocument()
    expect(screen.getAllByTestId('account-card')).toHaveLength(3)
  })

  it('formats CLP fallback total without decimal digits when decimalPlaces is 0', () => {
    render(<AccountBalancePanel netWorth={UNAVAILABLE_CLP} accounts={[]} />)
    const fallback = screen.getByTestId('net-worth-fallback')
    expect(fallback).toBeInTheDocument()
    // CLP has decimalPlaces: 0 — no trailing ".00" or ",00"
    expect(fallback.textContent).not.toMatch(/[.,]\d{2}$/)
  })
})

// ─── Tests — account cards ────────────────────────────────────────────────────

describe('AccountBalancePanel — account cards', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('renders account cards below header in ok state', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={threeAccounts} />)
    expect(screen.getAllByTestId('account-card')).toHaveLength(3)
  })

  it('renders all account names', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={threeAccounts} />)
    expect(screen.getByText('Savings')).toBeInTheDocument()
    expect(screen.getByText('Checking')).toBeInTheDocument()
    expect(screen.getByText('Cash')).toBeInTheDocument()
  })

  it('negative balance on individual card shows red color', () => {
    const overdraft = [makeAccount({ id: '99', name: 'Overdraft', currentBalance: -200 })]
    render(<AccountBalancePanel netWorth={OK} accounts={overdraft} />)
    expect(screen.getByTestId('account-balance-99')).toHaveStyle({ color: '#f28b82' })
  })

  it('positive balance shows light color', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={singleAccount} />)
    expect(screen.getByTestId('account-balance-1')).toHaveStyle({ color: '#e8eaed' })
  })

  it('asset cards are sorted by primary-currency balance desc across currencies', () => {
    const mixed: Account[] = [
      makeAccount({ id: '1', name: 'EUR Savings', currentBalance: 3000, pcCurrentBalance: 3000 }),
      makeAccount({ id: '2', name: 'CLP Main', currentBalance: 38135, pcCurrentBalance: 35, currencyCode: 'CLP', currencySymbol: '$', currencyDecimalPlaces: 0 }),
      makeAccount({ id: '3', name: 'Credit Card', currentBalance: -500, pcCurrentBalance: -500 }),
      makeAccount({ id: '4', name: 'USD Savings', currentBalance: 1200, pcCurrentBalance: 1100, currencyCode: 'USD', currencySymbol: '$' }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={mixed} />)
    const names = screen.getAllByTestId('account-name').map((el) => el.textContent)
    expect(names).toEqual(['EUR Savings', 'USD Savings', 'CLP Main', 'Credit Card'])
  })

  it('falls back to currentBalance for sorting when pcCurrentBalance is null', () => {
    const mixed: Account[] = [
      makeAccount({ id: '1', name: 'Small', currentBalance: 10, pcCurrentBalance: null }),
      makeAccount({ id: '2', name: 'Big', currentBalance: 900, pcCurrentBalance: null }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={mixed} />)
    const names = screen.getAllByTestId('account-name').map((el) => el.textContent)
    expect(names).toEqual(['Big', 'Small'])
  })

  it('hides paid-off liabilities (balance 0) but keeps zero-balance assets', () => {
    const withZero: Account[] = [
      makeAccount({ id: '1', name: 'Funded', currentBalance: 100, pcCurrentBalance: 100 }),
      makeAccount({ id: '2', name: 'Empty', currentBalance: 0, pcCurrentBalance: 0 }),
      makeAccount({ id: '3', name: 'Paid Loan', type: 'liabilities', currentBalance: 0, pcCurrentBalance: 0 }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={withZero} />)
    expect(screen.getAllByTestId('account-card')).toHaveLength(2)
    expect(screen.getByText('Empty')).toBeInTheDocument()
    expect(screen.queryByText('Paid Loan')).not.toBeInTheDocument()
    expect(screen.queryByTestId('account-group-liabilities')).not.toBeInTheDocument()
  })

  it('renders income accounts and liabilities in separate rows, income first', () => {
    const both: Account[] = [
      makeAccount({ id: '1', name: 'Loan', type: 'liabilities', currentBalance: -1000, pcCurrentBalance: -1000 }),
      makeAccount({ id: '2', name: 'Bank', currentBalance: 500, pcCurrentBalance: 500 }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={both} />)
    const assets = screen.getByTestId('account-group-income')
    const liabilities = screen.getByTestId('account-group-liabilities')
    expect(screen.getByTestId('account-group-label-income')).toHaveTextContent('Income accounts')
    expect(screen.getByTestId('account-group-label-liabilities')).toHaveTextContent('Liabilities')
    expect(assets).toHaveTextContent('Bank')
    expect(assets).not.toHaveTextContent('Loan')
    expect(liabilities).toHaveTextContent('Loan')
    expect(assets.compareDocumentPosition(liabilities) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('liability cards are sorted by debt desc (most negative first)', () => {
    const debts: Account[] = [
      makeAccount({ id: '1', name: 'Small Loan', type: 'liabilities', currentBalance: -100, pcCurrentBalance: -100 }),
      makeAccount({ id: '2', name: 'Mortgage', type: 'liabilities', currentBalance: -20000000, pcCurrentBalance: -18000, currencyCode: 'CLP', currencySymbol: '$', currencyDecimalPlaces: 0 }),
      makeAccount({ id: '3', name: 'Custody', type: 'liabilities', currentBalance: -1500, pcCurrentBalance: -1500 }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={debts} />)
    const names = screen.getAllByTestId('account-name').map((el) => el.textContent)
    expect(names).toEqual(['Mortgage', 'Custody', 'Small Loan'])
  })

  it('does not render the income row when only liabilities have balance', () => {
    const onlyDebt: Account[] = [
      makeAccount({ id: '1', name: 'Loan', type: 'liabilities', currentBalance: -1000, pcCurrentBalance: -1000 }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={onlyDebt} />)
    expect(screen.queryByTestId('account-group-income')).not.toBeInTheDocument()
    expect(screen.getByTestId('account-group-liabilities')).toBeInTheDocument()
  })

  it('renders credit cards (ccAsset) in their own row between income and liabilities', () => {
    const all: Account[] = [
      makeAccount({ id: '1', name: 'Loan', type: 'liabilities', accountRole: null, currentBalance: -1000, pcCurrentBalance: -1000 }),
      makeAccount({ id: '2', name: 'Visa', accountRole: 'ccAsset', currentBalance: -200, pcCurrentBalance: -200 }),
      makeAccount({ id: '3', name: 'Bank', accountRole: 'defaultAsset', currentBalance: 500, pcCurrentBalance: 500 }),
      makeAccount({ id: '4', name: 'Savings', accountRole: 'savingAsset', currentBalance: 900, pcCurrentBalance: 900 }),
      makeAccount({ id: '5', name: 'Wallet', accountRole: 'cashWalletAsset', currentBalance: 20, pcCurrentBalance: 20 }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={all} />)
    const income = screen.getByTestId('account-group-income')
    const cards = screen.getByTestId('account-group-credit-cards')
    const liabilities = screen.getByTestId('account-group-liabilities')
    expect(screen.getByTestId('account-group-label-credit-cards')).toHaveTextContent('Credit cards')
    expect(cards).toHaveTextContent('Visa')
    expect(income).not.toHaveTextContent('Visa')
    expect(income).toHaveTextContent('Savings')
    expect(income).toHaveTextContent('Wallet')
    expect(income.compareDocumentPosition(cards) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(cards.compareDocumentPosition(liabilities) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const names = screen.getAllByTestId('account-name').map((el) => el.textContent)
    expect(names).toEqual(['Savings', 'Bank', 'Wallet', 'Visa', 'Loan'])
  })

  it('credit cards are sorted by debt desc and zero-balance cards stay visible', () => {
    const cards: Account[] = [
      makeAccount({ id: '1', name: 'Paid Card', accountRole: 'ccAsset', currentBalance: 0, pcCurrentBalance: 0 }),
      makeAccount({ id: '2', name: 'Small Debt', accountRole: 'ccAsset', currentBalance: -50, pcCurrentBalance: -50 }),
      makeAccount({ id: '3', name: 'Big Debt', accountRole: 'ccAsset', currentBalance: -5000, pcCurrentBalance: -4.9, currencyCode: 'CLP', currencySymbol: '$', currencyDecimalPlaces: 0 }),
      makeAccount({ id: '4', name: 'Mid Debt', accountRole: 'ccAsset', currentBalance: -300, pcCurrentBalance: -300 }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={cards} />)
    const names = screen.getAllByTestId('account-name').map((el) => el.textContent)
    expect(names).toEqual(['Mid Debt', 'Small Debt', 'Big Debt', 'Paid Card'])
    expect(screen.queryByTestId('account-group-income')).not.toBeInTheDocument()
  })

  it('inactive accounts are not rendered as cards', () => {
    const withInactive: Account[] = [
      makeAccount({ id: '1', name: 'Active Account', active: true, currentBalance: 500 }),
      makeAccount({ id: '2', name: 'Inactive Account', active: false, currentBalance: 9999 }),
    ]
    render(<AccountBalancePanel netWorth={OK} accounts={withInactive} />)
    expect(screen.getAllByTestId('account-card')).toHaveLength(1)
    expect(screen.getByText('Active Account')).toBeInTheDocument()
    expect(screen.queryByText('Inactive Account')).not.toBeInTheDocument()
  })

  it('renders no card container when accounts is empty', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={[]} />)
    expect(screen.queryByTestId('account-card')).not.toBeInTheDocument()
  })
})

// ─── Tests — responsive ───────────────────────────────────────────────────────

describe('AccountBalancePanel — responsive: mobile', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('mobile'))

  it('renders loading skeleton with single column on mobile', () => {
    render(<AccountBalancePanel netWorth={LOADING} accounts={[]} />)
    const skeleton = screen.getByLabelText('Loading balances')
    const cardsContainer = skeleton.lastElementChild as HTMLElement
    expect(cardsContainer).toHaveStyle({ gridTemplateColumns: '1fr' })
  })

  it('responsive: uses 26px total on mobile', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={[]} />)
    expect(screen.getByTestId('net-worth-primary')).toHaveStyle({ fontSize: '26px' })
  })

  it('responsive: subline uses flex-wrap on mobile', () => {
    render(<AccountBalancePanel netWorth={OK_TWO_SECONDARIES} accounts={[]} />)
    expect(screen.getByTestId('net-worth-subline')).toHaveStyle({ flexWrap: 'wrap' })
  })

  it('renders account balance font-size 14px on mobile', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={singleAccount} />)
    expect(screen.getByTestId('account-balance-1')).toHaveStyle({ fontSize: '14px' })
  })

  it('renders cards in single column grid on mobile', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={singleAccount} />)
    const card = screen.getByTestId('account-card')
    expect(card.parentElement).toHaveStyle({ gridTemplateColumns: '1fr' })
  })
})

describe('AccountBalancePanel — responsive: tablet', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('tablet'))

  it('renders loading skeleton with two column grid on tablet', () => {
    render(<AccountBalancePanel netWorth={LOADING} accounts={[]} />)
    const skeleton = screen.getByLabelText('Loading balances')
    const cardsContainer = skeleton.lastElementChild as HTMLElement
    expect(cardsContainer).toHaveStyle({ gridTemplateColumns: '1fr 1fr' })
  })

  it('uses 26px primary total on tablet (compact)', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={[]} />)
    expect(screen.getByTestId('net-worth-primary')).toHaveStyle({ fontSize: '26px' })
  })

  it('renders account balance font-size 15px on tablet', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={singleAccount} />)
    expect(screen.getByTestId('account-balance-1')).toHaveStyle({ fontSize: '15px' })
  })

  it('renders cards in two column grid on tablet', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={singleAccount} />)
    const card = screen.getByTestId('account-card')
    expect(card.parentElement).toHaveStyle({ gridTemplateColumns: '1fr 1fr' })
  })
})

describe('AccountBalancePanel — responsive: desktop', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  it('responsive: uses 32px total on desktop', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={[]} />)
    expect(screen.getByTestId('net-worth-primary')).toHaveStyle({ fontSize: '32px' })
  })

  it('renders subline with · separator on desktop (two secondaries)', () => {
    render(<AccountBalancePanel netWorth={OK_TWO_SECONDARIES} accounts={[]} />)
    expect(screen.getByTestId('net-worth-subline')).toHaveTextContent('·')
  })

  it('renders account balance font-size 16px on desktop', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={singleAccount} />)
    expect(screen.getByTestId('account-balance-1')).toHaveStyle({ fontSize: '16px' })
  })

  it('renders cards container with overflowX auto on desktop', () => {
    render(<AccountBalancePanel netWorth={OK} accounts={singleAccount} />)
    const card = screen.getByTestId('account-card')
    expect(card.parentElement).toHaveStyle({ overflowX: 'auto' })
  })
})

// ─── Tests — tier 2: net by currency ─────────────────────────────────────────

describe('AccountBalancePanel — tier 2: net by currency', () => {
  beforeEach(() => vi.mocked(useBreakpoint).mockReturnValue('desktop'))

  const OK_THREE_CURRENCIES: NetWorthResult = {
    status: 'ok',
    primaryTotal: 5000,
    primaryCurrency: { code: 'EUR', symbol: '€', decimalPlaces: 2 },
    secondaries: [],
    excludedAccounts: [],
    fallbackPerCurrency: [],
    netByCurrency: [
      { currencyCode: 'CLP', symbol: 'CLP', decimalPlaces: 0, total: 4350000 },
      { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 547.5 },
      { currencyCode: 'USD', symbol: '$', decimalPlaces: 2, total: 120 },
    ],
  }

  const PARTIAL_WITH_NBC: NetWorthResult = {
    ...PARTIAL,
    netByCurrency: [
      { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 6000 },
    ],
  }

  const PARTIAL_SECONDARY_WITH_NBC: NetWorthResult = {
    ...PARTIAL_SECONDARY_SOME,
    netByCurrency: [
      { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: 5000 },
    ],
  }

  const NEGATIVE_NBC: NetWorthResult = {
    status: 'ok',
    primaryTotal: -19784.31,
    primaryCurrency: { code: 'EUR', symbol: '€', decimalPlaces: 2 },
    secondaries: [],
    excludedAccounts: [],
    fallbackPerCurrency: [],
    netByCurrency: [
      { currencyCode: 'CLP', symbol: 'CLP', decimalPlaces: 0, total: -19000000 },
      { currencyCode: 'EUR', symbol: '€', decimalPlaces: 2, total: -19784.31 },
    ],
  }

  it('renders net-by-currency tier in ok state with label and values', () => {
    render(<AccountBalancePanel netWorth={OK_THREE_CURRENCIES} accounts={[]} />)
    expect(screen.getByTestId('net-by-currency-label')).toBeInTheDocument()
    expect(screen.getByTestId('net-by-currency-label')).toHaveTextContent('By currency')
    expect(screen.getByTestId('net-by-currency-CLP')).toBeInTheDocument()
    expect(screen.getByTestId('net-by-currency-EUR')).toBeInTheDocument()
    expect(screen.getByTestId('net-by-currency-USD')).toBeInTheDocument()
  })

  it('renders net-by-currency tier in partial state', () => {
    render(<AccountBalancePanel netWorth={PARTIAL_WITH_NBC} accounts={[]} />)
    expect(screen.getByTestId('net-by-currency-label')).toBeInTheDocument()
    expect(screen.getByTestId('net-by-currency-EUR')).toBeInTheDocument()
  })

  it('renders net-by-currency tier in partialSecondary state', () => {
    render(<AccountBalancePanel netWorth={PARTIAL_SECONDARY_WITH_NBC} accounts={[]} />)
    expect(screen.getByTestId('net-by-currency-label')).toBeInTheDocument()
    expect(screen.getByTestId('net-by-currency-EUR')).toBeInTheDocument()
  })

  it('does NOT render net-by-currency tier in unavailable state', () => {
    render(<AccountBalancePanel netWorth={UNAVAILABLE} accounts={[]} />)
    expect(screen.queryByTestId('net-by-currency-label')).not.toBeInTheDocument()
  })

  it('does NOT render net-by-currency tier in loading state', () => {
    render(<AccountBalancePanel netWorth={LOADING} accounts={[]} />)
    expect(screen.queryByTestId('net-by-currency-label')).not.toBeInTheDocument()
  })

  it('net-by-currency renders negative values in red', () => {
    render(<AccountBalancePanel netWorth={NEGATIVE_NBC} accounts={[]} />)
    expect(screen.getByTestId('net-by-currency-value-CLP')).toHaveStyle({ color: '#f28b82' })
    expect(screen.getByTestId('net-by-currency-value-EUR')).toHaveStyle({ color: '#f28b82' })
  })
})
