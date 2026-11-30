import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { AccountInput, BillInput } from 'firefly-cashflow-engine'
import { ProjectionSettingsPanel } from '../ProjectionSettingsPanel'
import { CONFIG } from './fixtures'

vi.mock('../../../api/categories', () => ({
  fetchCategories: vi.fn(async () => [
    { id: '1', name: 'Food' },
    { id: '2', name: 'Casa' },
  ]),
}))

const accounts = [
  { id: '9', name: 'Mortgage', type: 'liabilities' },
  { id: '1', name: 'Checking', type: 'asset' },
] as AccountInput[]
const bills = [{ id: '5', name: 'Mortgage payment' }] as BillInput[]

function setup(onSave = vi.fn(async () => {}), onClose = vi.fn(), config = CONFIG) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ProjectionSettingsPanel
        baseUrl="https://ff.example.com"
        token="t"
        config={config}
        accounts={accounts}
        bills={bills}
        onSave={onSave}
        onClose={onClose}
      />
    </QueryClientProvider>,
  )
  return { onSave, onClose }
}

describe('ProjectionSettingsPanel', () => {
  it('saves the edited configuration', async () => {
    const user = userEvent.setup()
    const { onSave, onClose } = setup()
    await screen.findAllByLabelText('Food')

    const history = screen.getByLabelText('History months')
    await user.clear(history)
    await user.type(history, '9')
    await user.selectOptions(screen.getByLabelText('Default range mode'), 'max')
    await user.click(screen.getAllByLabelText('Food')[0]) // excluded categories
    await user.click(screen.getByRole('button', { name: 'Add debt link' }))
    await user.selectOptions(screen.getByLabelText('Liability 1'), '9')
    await user.selectOptions(screen.getByLabelText('Subscription 1'), '5')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    expect(onSave).toHaveBeenCalledWith({
      ...CONFIG,
      historyMonths: 9,
      rangeMode: 'max',
      excludedCategories: ['Impuestos', 'Food'],
      debtLinks: [{ liabilityId: '9', billId: '5' }],
    })
    expect(onClose).toHaveBeenCalled()
  })

  it('shows income grace days and patches it', async () => {
    const user = userEvent.setup()
    const { onSave } = setup()
    await screen.findAllByLabelText('Food')
    const grace = screen.getByLabelText('Income grace days')
    expect(grace).toHaveValue(5)
    await user.clear(grace)
    await user.type(grace, '8')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    expect(onSave).toHaveBeenCalledWith({ ...CONFIG, incomeGraceDays: 8 })
  })

  it('keeps fields it does not edit when saving', async () => {
    const user = userEvent.setup()
    const read = { ...CONFIG, fxOverrides: { USD: 0.9 }, excludedAccountIds: ['3', '4'], extra: 'keep' } as typeof CONFIG
    const { onSave } = setup(undefined, undefined, read)
    await screen.findAllByLabelText('Food')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    const saved = (onSave.mock.calls as unknown as unknown[][])[0][0] as Record<string, unknown>
    expect(saved.fxOverrides).toEqual({ USD: 0.9 })
    expect(saved.excludedAccountIds).toEqual(['3', '4'])
    expect(saved.extra).toBe('keep')
  })

  it('preserves the accounts configuration when saving', async () => {
    const user = userEvent.setup()
    const accountsCfg = {
      incomeAccountId: '1',
      fundAccountId: '4',
      defaultAccountId: '4',
      cards: [{ accountId: '8', cutDay: 5, payDay: 25, fromAccountId: '1', rule: 'statement' as const, paymentOverrides: [] }],
    }
    const read = { ...CONFIG, accounts: accountsCfg } as unknown as typeof CONFIG
    const { onSave } = setup(undefined, undefined, read)
    await screen.findAllByLabelText('Food')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    const saved = (onSave.mock.calls as unknown as unknown[][])[0][0] as Record<string, unknown>
    expect(saved.accounts).toEqual(accountsCfg)
  })

  it('only offers liabilities in the debt link select', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByRole('button', { name: 'Add debt link' }))
    const options = Array.from((screen.getByLabelText('Liability 1') as HTMLSelectElement).options).map((o) => o.text)
    expect(options).toEqual(['Select liability…', 'Mortgage'])
  })

  it('shows a validation error and does not save an invalid configuration', async () => {
    const user = userEvent.setup()
    const { onSave } = setup()
    await user.click(screen.getByRole('button', { name: 'Add debt link' })) // incomplete link
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('shows the error when saving fails', async () => {
    const user = userEvent.setup()
    setup(vi.fn(async () => { throw new Error('rev conflict') }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('rev conflict')
  })
})
