import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import { useProjection, SCENARIO_STORAGE_KEY } from './useProjection'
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
    accounts: { cards: [] },
  })),
  readConfig: vi.fn(),
  writeConfig: vi.fn(),
  loadProjectionData: vi.fn(),
  readScenarioIndex: vi.fn(),
  scenarioDiff: vi.fn(),
  computeProjection: vi.fn(),
  resolveAnnotationsChain: vi.fn(),
}))

const BASE_URL = 'https://firefly.example.com'
const TODAY = new Date(2026, 10, 29)
const DATA = { itemsDoc: { items: [{ id: 'x' }] } }
const ANNOTATIONS = [{ scopeId: 'base', scopeName: 'Base', note: 'hola', reminders: [] }]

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
    window.localStorage.clear()
    const e = await engine()
    vi.mocked(e.readScenarioIndex).mockResolvedValue({ version: 1, rev: 0, updatedAt: '', scenarios: [] })
    vi.mocked(e.readConfig).mockResolvedValue(CONFIG)
    vi.mocked(e.loadProjectionData).mockResolvedValue(DATA as never)
    vi.mocked(e.computeProjection).mockReturnValue(RESULT)
    vi.mocked(e.resolveAnnotationsChain).mockResolvedValue(ANNOTATIONS as never)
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

  it('loads the annotations chain of the scenario and passes it to computeProjection', async () => {
    const e = await engine()
    const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.status).toBe('ok'))
    expect(e.resolveAnnotationsChain).toHaveBeenCalledWith({ fake: 'client' }, 'base')
    expect(e.computeProjection).toHaveBeenLastCalledWith(expect.objectContaining({ annotations: ANNOTATIONS }))
  })

  it('computes without annotations when loading them fails', async () => {
    const e = await engine()
    vi.mocked(e.resolveAnnotationsChain).mockRejectedValue(new Error('annotations down'))
    const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.status).toBe('ok'))
    expect(result.current.result).toBe(RESULT)
    expect(e.computeProjection).toHaveBeenCalled()
    expect(vi.mocked(e.computeProjection).mock.calls.every(([arg]) => !('annotations' in arg))).toBe(true)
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

  describe('scenarios', () => {
    const INDEX = {
      version: 1 as const,
      rev: 1,
      updatedAt: '',
      scenarios: [
        { id: 'zeta', name: 'Zeta', basedOn: 'alpha', createdAt: '', updatedAt: '' },
        { id: 'alpha', name: 'Alpha', basedOn: 'base', createdAt: '', updatedAt: '' },
        { id: 'blank', name: 'Blank', basedOn: null, createdAt: '', updatedAt: '' },
      ],
    }

    beforeEach(async () => {
      const e = await engine()
      vi.mocked(e.readScenarioIndex).mockResolvedValue(INDEX as never)
      vi.mocked(e.scenarioDiff).mockResolvedValue({
        basedOn: 'alpha',
        upserts: [{ item: { id: 'a' }, change: 'added' }, { item: { id: 'b' }, change: 'modified' }],
        removedIds: ['c'],
      } as never)
    })

    it('defaults to Base, sorts scenarios by name and passes scenario base to the engine', async () => {
      const e = await engine()
      const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
      await waitFor(() => expect(result.current.status).toBe('ok'))
      expect(result.current.scenario).toBe('base')
      expect(result.current.scenarios.map((s) => s.name)).toEqual(['Alpha', 'Blank', 'Zeta'])
      expect(result.current.scenarioInfo).toBeNull()
      expect(e.loadProjectionData).toHaveBeenCalledWith(expect.objectContaining({ scenario: 'base' }))
      expect(e.scenarioDiff).not.toHaveBeenCalled()
    })

    it('reloads with the selected scenario, persists it and exposes the diff info', async () => {
      const e = await engine()
      const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
      await waitFor(() => expect(result.current.status).toBe('ok'))
      act(() => result.current.setScenario('zeta'))
      await waitFor(() => expect(result.current.scenarioInfo).not.toBeNull())
      expect(e.loadProjectionData).toHaveBeenLastCalledWith(expect.objectContaining({ scenario: 'zeta' }))
      expect(e.scenarioDiff).toHaveBeenCalledWith({ fake: 'client' }, 'zeta')
      expect(result.current.scenarioInfo).toEqual({ name: 'Zeta', basedOn: 'Alpha', changes: 3 })
      expect(window.localStorage.getItem(SCENARIO_STORAGE_KEY)).toBe('zeta')
    })

    it('names the origin Base or empty', async () => {
      const e = await engine()
      vi.mocked(e.scenarioDiff).mockResolvedValueOnce({ basedOn: 'base', upserts: [], removedIds: [] } as never)
      window.localStorage.setItem(SCENARIO_STORAGE_KEY, 'alpha')
      const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
      await waitFor(() => expect(result.current.scenarioInfo).toEqual({ name: 'Alpha', basedOn: 'Base', changes: 0 }))
      vi.mocked(e.scenarioDiff).mockResolvedValueOnce({ basedOn: null, upserts: [], removedIds: ['x'] } as never)
      act(() => result.current.setScenario('blank'))
      await waitFor(() => expect(result.current.scenarioInfo).toEqual({ name: 'Blank', basedOn: 'empty', changes: 1 }))
    })

    it('restores the persisted scenario on mount', async () => {
      const e = await engine()
      window.localStorage.setItem(SCENARIO_STORAGE_KEY, 'alpha')
      const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
      await waitFor(() => expect(result.current.status).toBe('ok'))
      expect(result.current.scenario).toBe('alpha')
      expect(e.loadProjectionData).toHaveBeenCalledTimes(1)
      expect(e.loadProjectionData).toHaveBeenCalledWith(expect.objectContaining({ scenario: 'alpha' }))
    })

    it('loads the annotations chain of the selected scenario', async () => {
      const e = await engine()
      window.localStorage.setItem(SCENARIO_STORAGE_KEY, 'alpha')
      const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
      await waitFor(() => expect(result.current.status).toBe('ok'))
      expect(e.resolveAnnotationsChain).toHaveBeenCalledWith({ fake: 'client' }, 'alpha')
      expect(e.resolveAnnotationsChain).not.toHaveBeenCalledWith(expect.anything(), 'base')
    })

    it('falls back to Base when the stored scenario no longer exists, without requesting it', async () => {
      const e = await engine()
      window.localStorage.setItem(SCENARIO_STORAGE_KEY, 'gone')
      const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
      await waitFor(() => expect(result.current.status).toBe('ok'))
      expect(result.current.scenario).toBe('base')
      expect(e.loadProjectionData).toHaveBeenCalledTimes(1)
      expect(e.loadProjectionData).toHaveBeenCalledWith(expect.objectContaining({ scenario: 'base' }))
    })

    it('falls back to Base when the index cannot be read', async () => {
      const e = await engine()
      vi.mocked(e.readScenarioIndex).mockRejectedValue(new Error('boom'))
      window.localStorage.setItem(SCENARIO_STORAGE_KEY, 'alpha')
      const { result } = renderHook(() => useProjection(BASE_URL, 'tok', TODAY), { wrapper: makeWrapper() })
      await waitFor(() => expect(result.current.status).toBe('ok'))
      expect(result.current.scenario).toBe('base')
    })
  })
})
