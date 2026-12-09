import { vi } from 'vitest'
import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CashflowProjectionCard } from '../CashflowProjectionCard'
import type { UseProjectionResult } from '../../../hooks/useProjection'
import { CONFIG, RESULT } from './fixtures'

export function makeProjection(over: Partial<UseProjectionResult> = {}): UseProjectionResult {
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

export function renderCard(projection: UseProjectionResult) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <CashflowProjectionCard projection={projection} baseUrl="https://ff.example.com" token="t" />
    </QueryClientProvider>,
  )
}
