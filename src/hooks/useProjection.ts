import { useCallback, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  computeProjection,
  createFireflyClient,
  defaultConfig,
  loadProjectionData,
  readConfig,
  writeConfig,
} from 'firefly-cashflow-engine'
import type { CashflowConfig, ProjectionData, ProjectionResult, RangeMode } from 'firefly-cashflow-engine'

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

  const dataQuery = useQuery({
    queryKey: ['cashflow', 'data', baseUrl, todayStr, config],
    queryFn: () =>
      loadProjectionData({
        baseUrl,
        token,
        fetch: window.fetch.bind(window),
        today: todayStr,
        config: config!,
      }),
    staleTime: STALE_MS,
    enabled: enabled && config !== null,
  })

  const [horizonOverride, setHorizonOverride] = useState<number | null>(null)
  const [rangeOverride, setRangeOverride] = useState<RangeMode | null>(null)

  const effectiveConfig = config ?? defaultConfig()
  const horizonMonths = horizonOverride ?? effectiveConfig.horizonMonths
  const rangeMode = rangeOverride ?? effectiveConfig.rangeMode
  const data = dataQuery.data ?? null

  const computed = useMemo(() => {
    if (!data || !config) return { result: null, error: null }
    try {
      return {
        result: computeProjection({
          today: todayStr,
          data,
          config,
          items: data.itemsDoc.items,
          horizonMonths,
          rangeMode,
        }),
        error: null,
      }
    } catch (err) {
      return { result: null, error: err instanceof Error ? err : new Error(String(err)) }
    }
  }, [data, config, todayStr, horizonMonths, rangeMode])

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
    void dataQuery.refetch()
  }, [configQuery, dataQuery])

  return {
    status,
    error,
    result: computed.result,
    data,
    config: effectiveConfig,
    configReady: configQuery.isSuccess,
    configError: (configQuery.error as Error | null) ?? null,
    refetchConfig,
    isFetching: configQuery.isFetching || dataQuery.isFetching,
    horizonMonths,
    setHorizonMonths: setHorizonOverride,
    rangeMode,
    setRangeMode: setRangeOverride,
    saveConfig,
    retry,
  }
}
