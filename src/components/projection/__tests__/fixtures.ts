import type { CashflowConfig, ProjectionResult } from 'firefly-cashflow-engine'

export const CONFIG: CashflowConfig = {
  version: 1,
  horizonMonths: 12,
  historyMonths: 6,
  excludedCategories: ['Impuestos'],
  subscriptionOnlyCategories: ['Casa'],
  excludedAccountIds: [],
  debtLinks: [],
  fxOverrides: {},
  rangeMode: 'mid',
  incomeGraceDays: 5,
  holidays: [],
  accounts: { incomeAccountId: '1', defaultAccountId: '1', cards: [] },
}

/** Three columns: the current month (partial) and two full months. */
export const RESULT: ProjectionResult = {
  months: ['2026-11', '2026-12', '2027-01'],
  currency: { code: 'EUR', decimalPlaces: 2 },
  income: {
    total: [0, 3000, 3000],
    rows: [{ id: 'salary', label: 'Salary', values: [0, 3000, 3000], cells: [null, null, null], plan: 3000, actual: 3000 }],
    planTotal: 3000,
    actualTotal: 3000,
  },
  variable: {
    total: [100, 600, 600],
    rows: [
      {
        id: 'Food',
        label: 'Food',
        values: [100, 400, 400],
        cells: [{ estimated: true }, { estimated: true }, { estimated: true }],
        plan: 400,
        actual: 450,
      },
      {
        id: 'Travel',
        label: 'Travel',
        values: [0, 200, 200],
        cells: [null, { manual: true, itemIds: ['trip-1'] }, null],
        plan: 0,
        actual: 0,
      },
    ],
    planTotal: 400,
    actualTotal: 450,
  },
  bills: {
    total: [50, 80, 80],
    rows: [{ id: 'b1', label: 'Netflix', values: [50, 80, 80], cells: [null, null, null], plan: 50, actual: 50 }],
    planTotal: 50,
    actualTotal: 50,
  },
  payments: {
    total: [0, 2000, 500],
    rows: [
      {
        id: 'm100',
        label: 'Renta M100',
        values: [0, 1500, 500],
        cells: [null, { range: { min: 1400, max: 1600 }, itemIds: ['m100-1'], dates: ['2026-12-21'] }, null],
        plan: 1500,
        actual: 1500,
      },
      { id: 'q3', label: 'Q3', values: [0, 500, 0], cells: [null, null, null], plan: 0, actual: 0 },
    ],
    planTotal: 1500,
    actualTotal: 1500,
  },
  currentMonth: {
    month: '2026-11',
    plan: { income: 3000, outflow: 1950, net: 1050 },
    actual: { income: 3000, outflow: 2000, net: 1000 },
  },
  outflow: [150, 3280, 1180],
  net: [-150, -280, 1820],
  balance: [850, 570, -1250],
  minBeforeIncome: { value: [800, -50, 300], date: ['2026-11-25', '2026-12-20', null], incomeDate: ['2026-11-30', '2026-12-28', null] },
  cashBeforeIncome: { value: [900, -20, 500], date: ['2026-11-26', '2026-12-21', null] },
  startingBalance: 1000,
  debts: [
    { id: 'd1', label: 'Aplazamientos AEAT', kind: 'installments', startRemaining: 2000, remaining: [2000, 500, 0], payoffMonth: '2027-01' },
    { id: 'd2', label: 'Loan', kind: 'liability', startRemaining: 9000, remaining: [9000, 8900, 8800], payoffMonth: null },
  ],
  accountNeeds: [
    { accountId: '7', accountName: 'BBVA Negocios', month: '2026-12', amount: 2000, earliestDate: '2026-12-21' },
    { accountId: '7', accountName: 'BBVA Negocios', month: '2026-10', amount: 99, earliestDate: '2026-10-05' },
  ],
  incomeReference: null,
  notes: [],
  reminders: [],
  categoryStats: [],
  accountBalances: {
    rows: [
      {
        id: '1', name: 'Checking', currency: 'EUR', kind: 'asset',
        start: 1000, startPrimary: 1000, endOfMonth: [900, 1500, -200], endOfMonthPrimary: [900, 1500, -200],
        minPrimary: -200, minDate: '2027-01-20',
        minBeforeIncome: [730, -100, 230], minBeforeIncomePrimary: [730, -100, 230],
      },
      {
        id: '2', name: 'Dollar savings', currency: 'USD', kind: 'asset',
        start: 500, startPrimary: 460, endOfMonth: [500, 500, 500], endOfMonthPrimary: [460, 460, 460],
        minPrimary: 460, minDate: null,
        minBeforeIncome: [500, 500, 500], minBeforeIncomePrimary: [460, 460, 460],
      },
      {
        id: '3', name: 'Visa', currency: 'EUR', kind: 'card',
        start: -300, startPrimary: -300, endOfMonth: [-400, 0, -100], endOfMonthPrimary: [-400, 0, -100],
        minPrimary: -400, minDate: '2026-11-25',
        minBeforeIncome: [-400, -420, -400], minBeforeIncomePrimary: [-400, -420, -400],
        card: {
          payment: [400, 0, 150], paymentPrimary: [400, 0, 150],
          paymentActual: [0, 0, 0], paymentActualPrimary: [0, 0, 0],
          installments: [100, 0, 50], installmentsPrimary: [100, 0, 50],
          installmentsRemaining: [300, 300, 250], installmentsRemainingPrimary: [300, 300, 250],
          hasInstallments: true,
        },
      },
      {
        id: 'unassigned', name: 'Unassigned', currency: 'EUR', kind: 'unassigned',
        start: 0, startPrimary: 0, endOfMonth: [10, 10, 10], endOfMonthPrimary: [10, 10, 10],
        minPrimary: 0, minDate: null,
        minBeforeIncome: [10, 10, 10], minBeforeIncomePrimary: [10, 10, 10],
      },
    ],
    transfers: [
      { date: '2026-12-05', fromId: '1', toId: '3', amountPrimary: 400, reason: 'cardPayment' },
      { date: '2027-01-20', fromId: '2', toId: '1', amountPrimary: 200, reason: 'allocation' },
    ],
    check: [0, 0, 0],
    checkMinBeforeIncome: [0, 0, 0],
    assignments: [],
  },
  milestones: {
    debts: [
      { id: 'd1', label: 'Car loan', payoffMonth: '2026-12', beyondHorizon: false },
      { id: 'd2', label: 'Mortgage', payoffMonth: null, beyondHorizon: true },
    ],
    cashPositiveFrom: '2026-12',
    totalPositiveFrom: null,
    worstCash: { value: -20, month: '2026-12' },
    savings: { monthlyAverage: 350, months: 2, fromMonth: '2026-12' },
  },
  warnings: [
    { code: 'negativeBalance', month: '2027-01', amount: -1250, message: 'Balance goes negative in Jan 27' },
    { code: 'noHistory', message: 'No history available' },
  ],
  meta: {
    today: '2026-11-29',
    horizonMonths: 2,
    historyMonths: 6,
    historyMonthsUsed: 5,
    historyRange: { from: '2026-05-01', to: '2026-11-29' },
    rangeMode: 'mid',
    ratesUsed: { USD: { factor: 0.92, date: '2026-11-20', source: 'firefly' } },
    scenario: false,
  },
}

/** RESULT with an `other-outflows` row (in Planned payments) and an `other-income` row (in Income), both broken down by category. */
export const RESULT_WITH_OTHER: ProjectionResult = {
  ...RESULT,
  income: {
    ...RESULT.income,
    rows: [
      ...RESULT.income.rows,
      {
        id: 'other-income',
        label: 'Other income',
        values: [0, 0, 0],
        cells: [null, null, null],
        plan: 0,
        actual: 120,
        breakdown: [
          {
            category: 'Refunds',
            actual: 120,
            transactions: [
              { journalId: 'j9', groupId: 'g9', date: '2026-11-03', description: 'Shop refund', accountId: '1', accountName: 'Checking', amount: 120, currency: 'EUR', amountPrimary: 120 },
            ],
          },
        ],
      },
    ],
  },
  payments: {
    ...RESULT.payments,
    rows: [
      ...RESULT.payments.rows,
      {
        id: 'other-outflows',
        label: 'Other outflows',
        values: [0, 0, 0],
        cells: [null, null, null],
        plan: 0,
        actual: 95,
        breakdown: [
          {
            category: 'Gifts',
            actual: 75,
            transactions: [
              { journalId: 'j1', groupId: 'g1', date: '2026-11-02', description: 'Birthday present', accountId: '1', accountName: 'Checking', amount: 50, currency: 'EUR', amountPrimary: 50 },
              { journalId: 'j2', groupId: 'g2', date: '2026-11-05', description: 'Flowers abroad', accountId: '2', accountName: 'Dollar savings', amount: 27.5, currency: 'USD', amountPrimary: 25 },
            ],
          },
          { category: 'Uncategorized', actual: 20, transactions: [
            { journalId: 'j3', groupId: 'g3', date: '2026-11-07', description: 'Misc', accountId: null, accountName: null, amount: 20, currency: 'EUR', amountPrimary: 20 },
          ] },
        ],
      },
    ],
  },
}

/** RESULT whose variable section has a budget group (`Clothing`, with 18.05 of rollover) with two member categories, next to the plain `Food` row. */
export function resultWithBudget(rollover: number | null = 18.05): ProjectionResult {
  const member = (id: string, actual: number) => ({
    id: `budget:7:${id}`,
    label: id,
    values: [0, 0, 0],
    cells: [null, null, null],
    plan: 0,
    actual,
  })
  return {
    ...RESULT,
    variable: {
      ...RESULT.variable,
      rows: [
        ...RESULT.variable.rows.slice(0, 1),
        {
          id: 'budget:7',
          label: 'Clothing',
          kind: 'budgetGroup',
          budget: { id: '7', name: 'Clothing', autoType: 'reset', rollover },
          values: [30, 200, 200],
          cells: [null, null, null],
          plan: 218.05,
          actual: 188.05,
          children: [member('Shirts', 120.5), member('Shoes', 67.55)],
        },
      ],
    },
  }
}
