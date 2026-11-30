import { useCallback, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  computeProjection,
  createFireflyClient,
  defaultConfig,
  loadProjectionData,
  readConfig,
  readScenarioIndex,
  resolveAnnotationsChain,
  scenarioDiff,
  writeConfig,
} from 'firefly-cashflow-engine'
import type { CashflowConfig, ProjectionData, ProjectionResult, RangeMode, ScenarioEntry } from 'firefly-cashflow-engine'

export const BASE_SCENARIO = 'base'
export const SCENARIO_STORAGE_KEY = 'cashflow.scenario'

export interface ScenarioInfo {
  name: string
  /** "Base", the name of another scenario, or "empty". */
  basedOn: string
  /** Upserts plus removed items of the scenario diff. */
  changes: number
}

function readStoredScenario(): string {
  try {
    return window.localStorage.getItem(SCENARIO_STORAGE_KEY) || BASE_SCENARIO
  } catch {
    return BASE_SCENARIO
  }
}

export interface UseProjectionResult {
  status: 'loading' | 'error' | 'ok'
  error: Error | null
  result: ProjectionResult | null
  data: ProjectionData | null
  config: CashflowConfig
  /** True once the stored config was read successfully (the defaults are not a valid base to save). */
  configReady: boolean
  configError: Error | null
  /** Re-reads the stored config; null when the read failed. */
  refetchConfig: () => Promise<{ config: CashflowConfig; updatedAt: number } | null>
  isFetching: boolean
  horizonMonths: number
  setHorizonMonths: (months: number) => void
  rangeMode: RangeMode
  setRangeMode: (mode: RangeMode) => void
  /** Active scenario id ('base' or a saved scenario); falls back to 'base' when the stored one no longer exists. */
  scenario: string
  setScenario: (id: string) => void
  /** Saved scenarios, sorted by name. */
  scenarios: ScenarioEntry[]
  /** Set only while a non-Base scenario is active and its diff is loaded. */
  scenarioInfo: ScenarioInfo | null
  saveConfig: (next: CashflowConfig) => Promise<void>
  retry: () => void
}

const STALE_MS = 5 * 60_000

function makeClient(baseUrl: string, token: string) {
  return createFireflyClient({ baseUrl, token, fetch: window.fetch.bind(window) })
}

export function useProjection(baseUrl: string, token: string, today: Date): UseProjectionResult {
  const queryClient = useQueryClient()
  const enabled = !!baseUrl && !!token
  const todayStr = format(today, 'yyyy-MM-dd')

  // Token excluded from the keys (same convention as useNetWorth)
  const configQuery = useQuery({
    queryKey: ['cashflow', 'config', baseUrl],
    queryFn: () => readConfig(makeClient(baseUrl, token)),
    staleTime: STALE_MS,
    enabled,
  })
  const config = configQuery.data ?? null

  const indexQuery = useQuery({
    queryKey: ['cashflow', 'scenarios', baseUrl],
    queryFn: () => readScenarioIndex(makeClient(baseUrl, token)),
    staleTime: STALE_MS,
    enabled,
  })
  const scenarios = useMemo(
    () => [...(indexQuery.data?.scenarios ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [indexQuery.data],
  )
  const [storedScenario, setStoredScenario] = useState<string>(readStoredScenario)
  const scenario = scenarios.some((s) => s.id === storedScenario) ? storedScenario : BASE_SCENARIO
  const indexSettled = indexQuery.isSuccess || indexQuery.isError

  const setScenario = useCallback((id: string) => {
    setStoredScenario(id)
    try {
      window.localStorage.setItem(SCENARIO_STORAGE_KEY, id)
    } catch {
      // storage unavailable: the selection just is not remembered
    }
  }, [])

  const dataQuery = useQuery({
    queryKey: ['cashflow', 'data', baseUrl, todayStr, config, scenario],
    queryFn: () =>
      loadProjectionData({
        baseUrl,
        token,
        fetch: window.fetch.bind(window),
        today: todayStr,
        config: config!,
        scenario,
      }),
    staleTime: STALE_MS,
    // Wait for the index so a stored scenario that no longer exists is never requested.
    enabled: enabled && config !== null && indexSettled,
  })

  // Notes and reminders of the scenario chain. Optional: if loading fails the projection is computed without them.
  const annotationsQuery = useQuery({
    queryKey: ['cashflow', 'annotations', baseUrl, scenario],
    queryFn: () => resolveAnnotationsChain(makeClient(baseUrl, token), scenario),
    staleTime: STALE_MS,
    retry: false,
    enabled: enabled && config !== null && indexSettled,
  })
  const annotationsSettled = annotationsQuery.isSuccess || annotationsQuery.isError
  const annotations = annotationsQuery.data

  // The combined rev changes when any document in the scenario chain changes.
  const itemsRev = dataQuery.data?.itemsDoc.rev
  const diffQuery = useQuery({
    queryKey: ['cashflow', 'scenarioDiff', baseUrl, scenario, itemsRev],
    queryFn: () => scenarioDiff(makeClient(baseUrl, token), scenario),
    staleTime: STALE_MS,
    enabled: enabled && scenario !== BASE_SCENARIO && dataQuery.data !== undefined,
  })
  const diff = diffQuery.data
  const entry = scenarios.find((s) => s.id === scenario)
  let scenarioInfo: ScenarioInfo | null = null
  if (scenario !== BASE_SCENARIO && entry && diff) {
    const origin = diff.basedOn
    scenarioInfo = {
      name: entry.name,
      basedOn:
        origin === null ? 'empty' : origin === BASE_SCENARIO ? 'Base' : (scenarios.find((s) => s.id === origin)?.name ?? origin),
      changes: diff.upserts.length + diff.removedIds.length,
    }
  }

  const [horizonOverride, setHorizonOverride] = useState<number | null>(null)
  const [rangeOverride, setRangeOverride] = useState<RangeMode | null>(null)

  const effectiveConfig = config ?? defaultConfig()
  const horizonMonths = horizonOverride ?? effectiveConfig.horizonMonths
  const rangeMode = rangeOverride ?? effectiveConfig.rangeMode
  const data = dataQuery.data ?? null

  const computed = useMemo(() => {
    if (!data || !config || !annotationsSettled) return { result: null, error: null }
    try {
      return {
        result: computeProjection({
          today: todayStr,
          data,
          config,
          items: data.itemsDoc.items,
          horizonMonths,
          rangeMode,
          ...(annotations ? { annotations } : {}),
        }),
        error: null,
      }
    } catch (err) {
      return { result: null, error: err instanceof Error ? err : new Error(String(err)) }
    }
  }, [data, config, todayStr, horizonMonths, rangeMode, annotations, annotationsSettled])

  const queryError = (configQuery.error ?? dataQuery.error) as Error | null
  const error = queryError ?? computed.error

  let status: UseProjectionResult['status'] = 'loading'
  if (error) status = 'error'
  else if (computed.result) status = 'ok'

  const saveConfig = useCallback(
    async (next: CashflowConfig) => {
      const saved = await writeConfig(makeClient(baseUrl, token), next)
      queryClient.setQueryData(['cashflow', 'config', baseUrl], saved)
      await queryClient.invalidateQueries({ queryKey: ['cashflow'] })
      setHorizonOverride(null)
      setRangeOverride(null)
    },
    [baseUrl, token, queryClient],
  )

  const refetchConfig = useCallback(async () => {
    const r = await configQuery.refetch()
    return r.data ? { config: r.data, updatedAt: r.dataUpdatedAt } : null
  }, [configQuery])

  const retry = useCallback(() => {
    void configQuery.refetch()
    void indexQuery.refetch()
    void dataQuery.refetch()
    void annotationsQuery.refetch()
  }, [configQuery, indexQuery, dataQuery, annotationsQuery])

  return {
    status,
    error,
    result: computed.result,
    data,
    config: effectiveConfig,
    configReady: configQuery.isSuccess,
    configError: (configQuery.error as Error | null) ?? null,
    refetchConfig,
    isFetching: configQuery.isFetching || dataQuery.isFetching || indexQuery.isFetching || annotationsQuery.isFetching,
    horizonMonths,
    setHorizonMonths: setHorizonOverride,
    rangeMode,
    setRangeMode: setRangeOverride,
    scenario,
    setScenario,
    scenarios,
    scenarioInfo,
    saveConfig,
    retry,
  }
}
