import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import { useProjection } from './useProjection'
import { CONFIG, RESULT } from '../components/projection/__tests__/fixtures'

vi.mock('firefly-cashflow-engine', () => ({
  createFireflyClient: vi.fn(() => ({ fake: 'client' })),
  defaultConfig: vi.fn(() => ({
    version: 1,
    horizonMonths: 12,
    historyMonths: 6,
    excludedCategories: [],
    subscriptionOnlyCategories: [],
    excludedAccountIds: [],
    debtLinks: [],
    fxOverrides: {},
    rangeMode: 'mid',
    accounts: { operatingAccountIds: [], cards: [] },
  })),
  readConfig: vi.fn(),
  writeConfig: vi.fn(),
  loadProjectionData: vi.fn(),
  computeProjection: vi.fn(),
}))

const BASE_URL = 'https://firefly.example.com'
const TODAY = new Date(2026, 10, 29)
const DATA = { itemsDoc: { items: [{ id: 'x' }] } }

function makeWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return ({ children }: { children: React.ReactNode }) => createElement(QueryClientProvider, { client }, children)
}

async function engine() {
  return await import('firefly-cashflow-engine')
}

describe('useProjection', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    const e = await engine()
    vi.mocked(e.readConfig).mockResolvedValue(CONFIG)
    vi.mocked(e.loadProjectionData).mockResolvedValue(DATA as never)
    vi.mocked(e.computeProjection).mockReturnValue(RESULT)
  })

  it('starts loading and ends ok with the computed projection', async () => {
    const e = await engine()
    const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ok'))
    expect(result.current.result).toBe(RESULT)
    expect(e.loadProjectionData).toHaveBeenCalledWith(
      expect.objectContaining({ baseUrl: BASE_URL, token: 'tok', today: '2026-11-29', config: CONFIG }),
    )
    expect(e.computeProjection).toHaveBeenCalledWith(
      expect.objectContaining({ today: '2026-11-29', horizonMonths: 12, rangeMode: 'mid', items: DATA.itemsDoc.items }),
    )
  })

  it('is disabled without baseUrl or token', async () => {
    const e = await engine()
    const { result } = renderHook(() => useProjection('', '', TODAY), { wrapper: makeWrapper() })
    expect(result.current.status).toBe('loading')
    expect(e.readConfig).not.toHaveBeenCalled()
  })

  it('reports error when loading fails and retries', async () => {
    const e = await engine()
    vi.mocked(e.loadProjectionData).mockRejectedValueOnce(new Error('network down'))
    const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.message).toBe('network down')

    act(() => result.current.retry())
    await waitFor(() => expect(result.current.status).toBe('ok'))
  })

  it('recomputes when horizon or range mode change without reloading data', async () => {
    const e = await engine()
    const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.status).toBe('ok'))

    act(() => result.current.setHorizonMonths(24))
    act(() => result.current.setRangeMode('max'))
    await waitFor(() => expect(result.current.horizonMonths).toBe(24))
    expect(e.computeProjection).toHaveBeenLastCalledWith(expect.objectContaining({ horizonMonths: 24, rangeMode: 'max' }))
    expect(e.loadProjectionData).toHaveBeenCalledTimes(1)
  })

  it('saveConfig writes through the engine and reloads', async () => {
    const e = await engine()
    const next = { ...CONFIG, historyMonths: 9 }
    vi.mocked(e.writeConfig).mockResolvedValue(next)
    vi.mocked(e.readConfig).mockResolvedValue(CONFIG)
    const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.status).toBe('ok'))

    vi.mocked(e.readConfig).mockResolvedValue(next)
    await act(async () => {
      await result.current.saveConfig(next)
    })
    expect(e.writeConfig).toHaveBeenCalledWith({ fake: 'client' }, next)
    await waitFor(() => expect(result.current.config.historyMonths).toBe(9))
    expect(e.loadProjectionData).toHaveBeenLastCalledWith(expect.objectContaining({ config: next }))
  })
})
