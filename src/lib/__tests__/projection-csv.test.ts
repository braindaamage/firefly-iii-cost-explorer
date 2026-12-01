import { RESULT_WITH_OTHER } from '../../components/projection/__tests__/fixtures'
import { describe, it, expect, vi } from 'vitest'
import { buildProjectionCSV, exportProjectionCSV } from '../projection-csv'
import { downloadCSV } from '../csv-export'
vi.mock('../csv-export', async (orig) => ({ ...(await orig<typeof import('../csv-export')>()), downloadCSV: vi.fn() }))
import { RESULT, resultWithBudget } from '../../components/projection/__tests__/fixtures'

describe('buildProjectionCSV', () => {
  it('writes groups, children of expanded groups, and totals', () => {
    const lines = buildProjectionCSV(RESULT, new Set(['payments'])).split('\r\n')
    expect(lines[0]).toBe('Item,Nov plan,Nov actual,Rest of Nov,Dec 26,Jan 27')
    expect(lines).toContain('Income,3000.00,3000.00,0.00,3000.00,3000.00')
    expect(lines).toContain('Variable spending,400.00,450.00,100.00,600.00,600.00')
    expect(lines).toContain('Planned payments,1500.00,1500.00,0.00,2000.00,500.00')
    expect(lines).toContain('  Renta M100,1500.00,1500.00,0.00,1500.00,500.00')
    expect(lines.some((l) => l.includes('Food'))).toBe(false)
    expect(lines.slice(-5)).toEqual([
      'Outflow,1950.00,2000.00,150.00,3280.00,1180.00',
      'Net,1050.00,1000.00,-150.00,-280.00,1820.00',
      'Balance,,,850.00,570.00,-1250.00',
      'Min. before income,,,800.00,-50.00,300.00',
      'Cash before income,,,900.00,-20.00,500.00',
    ])
  })

  it('includes every child when all groups are expanded', () => {
    const csv = buildProjectionCSV(RESULT, new Set(['income', 'variable', 'bills', 'payments']))
    expect(csv).toContain('  Food,400.00,450.00,100.00,400.00,400.00')
    expect(csv).toContain('  Netflix,50.00,50.00,50.00,80.00,80.00')
    expect(csv.split('\r\n')).toHaveLength(1 + 4 + 1 + 2 + 1 + 2 + 4 + 1)
  })

  it('includes the account rows, indented, when Balance is expanded', () => {
    const lines = buildProjectionCSV(RESULT, new Set(['balance'])).split('\r\n')
    const i = lines.indexOf('Balance,,,850.00,570.00,-1250.00')
    expect(lines.slice(i + 1)).toEqual([
      '  Checking,,,900.00,1500.00,-200.00',
      '  Dollar savings,,,460.00,460.00,460.00',
      '  Visa,,,-400.00,0.00,-100.00',
      '    ↳ Payment,,,400.00,0.00,150.00',
      '    ↳ of which installments,,,100.00,0.00,50.00',
      '    ↳ Installments pending,,,300.00,300.00,250.00',
      '  Unassigned,,,10.00,10.00,10.00',
      'Min. before income,,,800.00,-50.00,300.00',
      'Cash before income,,,900.00,-20.00,500.00',
    ])
    expect(buildProjectionCSV(RESULT, new Set(['payments'])).split('\r\n')).not.toContain('  Checking,,,900.00,1500.00,-200.00')
  })

  it('omits installment sub-rows when the card has none', () => {
    const rows = RESULT.accountBalances.rows.map((r) => (r.card ? { ...r, card: { ...r.card, hasInstallments: false } } : r))
    const csv = buildProjectionCSV({ ...RESULT, accountBalances: { ...RESULT.accountBalances, rows } }, new Set(['balance']))
    expect(csv).toContain('    ↳ Payment,,,400.00,0.00,150.00')
    expect(csv).not.toContain('installments')
  })

  it('includes the Min. before income account rows, indented, when it is expanded', () => {
    const lines = buildProjectionCSV(RESULT, new Set(['minBeforeIncome'])).split('\r\n')
    const i = lines.indexOf('Min. before income,,,800.00,-50.00,300.00')
    expect(lines.slice(i + 1)).toEqual([
      '  Checking,,,730.00,-100.00,230.00',
      '  Dollar savings,,,460.00,460.00,460.00',
      '  Visa,,,-400.00,-420.00,-400.00',
      '  Unassigned,,,10.00,10.00,10.00',
      'Cash before income,,,900.00,-20.00,500.00',
    ])
  })
})

describe('exportProjectionCSV filename', () => {
  it('has no scenario part for Base and includes the id otherwise', () => {
    exportProjectionCSV(RESULT, new Set())
    exportProjectionCSV(RESULT, new Set(), 'base')
    exportProjectionCSV(RESULT, new Set(), 'plan-b')
    const names = vi.mocked(downloadCSV).mock.calls.map((c) => c[1])
    expect(names[0]).toMatch(/^cost-explorer-cashflow-projection-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(names[1]).toBe(names[0])
    expect(names[2]).toMatch(/^cost-explorer-cashflow-projection-plan-b-\d{4}-\d{2}-\d{2}\.csv$/)
  })

  it('includes the category sub-rows of Other outflows when expanded, Actual only', () => {
    const lines = buildProjectionCSV(RESULT_WITH_OTHER, new Set(['payments', 'other:payments:other-outflows'])).split('\r\n')
    const i = lines.indexOf('  Other outflows,0.00,95.00,0.00,0.00,0.00')
    expect(i).toBeGreaterThan(-1)
    expect(lines.slice(i + 1, i + 3)).toEqual(['    ↳ Gifts,,75.00,,,', '    ↳ Uncategorized,,20.00,,,'])
    const collapsed = buildProjectionCSV(RESULT_WITH_OTHER, new Set(['payments']))
    expect(collapsed).not.toContain('↳ Gifts')
  })

  it('writes the group row and, when unfolded, its members indented', () => {
    const folded = buildProjectionCSV(resultWithBudget(), new Set(['variable'])).split('\r\n')
    expect(folded).toContain('  Clothing,218.05,188.05,30.00,200.00,200.00')
    expect(folded.some((l) => l.includes('Shirts'))).toBe(false)
    const open = buildProjectionCSV(resultWithBudget(), new Set(['variable', 'budget:variable:budget:7'])).split('\r\n')
    expect(open).toContain('    ↳ Shirts,,120.50,0.00,0.00,0.00')
  })
})
