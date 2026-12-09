import { useState } from 'react'
import type { CashflowConfig } from 'firefly-cashflow-engine'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import type { UseProjectionResult } from '../../hooks/useProjection'
import { formatCurrency } from '../../lib/format-currency'
import { exportProjectionCSV } from '../../lib/projection-csv'
import { DEFAULT_EXPANDED, monthLabel } from '../../lib/projection-rows'
import type { ExpandKey } from '../../lib/projection-rows'
import { GearIcon, HorizonInput, Segmented } from './controls'
import { OtherBreakdownDrawer } from './OtherBreakdownDrawer'
import type { OtherBreakdownSelection } from './OtherBreakdownDrawer'
import { ProjectionSettingsPanel } from './ProjectionSettingsPanel'
import { MobileControls } from './mobile/MobileControls'
import { MobileResults } from './mobile/MobileResults'
import { ProjectionChart } from './ProjectionChart'
import { ProjectionSkeleton } from './ProjectionSkeleton'
import { ProjectionTable } from './ProjectionTable'
import { AccountNeedsSection, BalanceNotes, MilestonesList, NotesBlock, ProjectionLegend } from './sections'
import { HORIZON_PRESETS, RANGE_MODES, buttonStyle, fontFamily, mutedStyle } from './shared'
import { WarningsSection } from './WarningsSection'

export interface CashflowProjectionCardProps {
  projection: UseProjectionResult
  baseUrl: string
  token: string
}

const panelStyle: React.CSSProperties = {
  backgroundColor: '#1e1e1e',
  border: '1px solid #3c4043',
  borderRadius: '8px',
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  fontFamily,
}

export function CashflowProjectionCard({ projection, baseUrl, token }: CashflowProjectionCardProps) {
  const breakpoint = useBreakpoint()
  const [expanded, setExpanded] = useState<ReadonlySet<ExpandKey>>(() => new Set(DEFAULT_EXPANDED))
  const [selection, setSelection] = useState<OtherBreakdownSelection | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [panelConfig, setPanelConfig] = useState<{ config: CashflowConfig; updatedAt: number } | null>(null)

  const { status, result, data, configReady, configError } = projection

  async function toggleSettings() {
    if (showSettings) {
      setShowSettings(false)
      return
    }
    // Re-read the stored config so the panel never edits (and saves) a stale copy.
    const fresh = await projection.refetchConfig()
    if (!fresh) return
    setPanelConfig(fresh)
    setShowSettings(true)
  }

  function toggle(key: ExpandKey) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const compact = breakpoint === 'mobile'
  // Month picked in the chart: highlights its column on desktop (none by default, a second click clears it);
  // on mobile there is always one (the first by default) because the list below shows it.
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null)
  const monthCount = result?.months.length ?? 0
  const activeMonth = selectedMonth !== null && selectedMonth < monthCount ? selectedMonth : compact && monthCount > 0 ? 0 : null
  function selectMonth(i: number) {
    setSelectedMonth((prev) => (compact ? i : prev === i ? null : i))
  }
  const meta = result?.meta
  const fmt = result ? (n: number) => formatCurrency(n, result.currency.code, result.currency.decimalPlaces) : null
  const rates = meta ? Object.entries(meta.ratesUsed) : []

  return (
    <div style={{ ...panelStyle, padding: compact ? '14px' : '20px', gap: compact ? '12px' : '16px' }} data-testid="cashflow-projection-card">
      {compact ? (
        <MobileControls
          projection={projection}
          hasResult={!!result}
          showSettings={showSettings}
          onToggleSettings={() => void toggleSettings()}
          onExport={() => result && exportProjectionCSV(result, expanded, projection.scenario)}
        />
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 500, color: '#e8eaed', fontFamily, flex: '1 1 auto' }}>
            Cash flow projection
          </h2>
          <div style={{ ...mutedStyle, display: 'flex', alignItems: 'center', gap: '6px' }}>
            Horizon (months)
            <Segmented
              label="Horizon presets"
              options={HORIZON_PRESETS}
              value={projection.horizonMonths}
              onChange={projection.setHorizonMonths}
            />
            <HorizonInput value={projection.horizonMonths} onChange={projection.setHorizonMonths} />
          </div>
          <label style={{ ...mutedStyle, display: 'flex', alignItems: 'center', gap: '6px' }}>
            Scenario
            <select
              aria-label="Scenario"
              value={projection.scenario}
              onChange={(e) => projection.setScenario(e.target.value)}
              style={{ ...buttonStyle, backgroundColor: '#1e1e1e' }}
            >
              <option value="base">Base</option>
              {projection.scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div style={{ ...mutedStyle, display: 'flex', alignItems: 'center', gap: '6px' }}>
            Range
            <Segmented label="Range mode" options={RANGE_MODES} value={projection.rangeMode} onChange={projection.setRangeMode} />
          </div>
          <button
            type="button"
            aria-label="Open projection settings"
            aria-expanded={showSettings}
            disabled={!configReady}
            title={
              configReady
                ? undefined
                : configError
                  ? `Settings unavailable: the stored configuration could not be loaded (${configError.message})`
                  : 'Settings unavailable until the stored configuration is loaded'
            }
            onClick={() => void toggleSettings()}
            style={{
              background: 'none',
              border: 'none',
              cursor: configReady ? 'pointer' : 'not-allowed',
              opacity: configReady ? 1 : 0.4,
              color: '#9aa0a6',
              padding: 0,
              display: 'flex',
            }}
          >
            <GearIcon />
          </button>
          <button
            type="button"
            disabled={!result}
            onClick={() => result && exportProjectionCSV(result, expanded, projection.scenario)}
            style={{ ...buttonStyle, opacity: result ? 1 : 0.5 }}
          >
            Export CSV
          </button>
        </div>
      )}

      {showSettings && panelConfig && (
        <ProjectionSettingsPanel
          key={panelConfig.updatedAt}
          baseUrl={baseUrl}
          token={token}
          config={panelConfig.config}
          accounts={data?.accounts ?? []}
          bills={data?.bills ?? []}
          onSave={projection.saveConfig}
          onClose={() => setShowSettings(false)}
        />
      )}

      {status === 'loading' && <ProjectionSkeleton mobile={compact} />}

      {status === 'error' && (
        <div
          role="alert"
          style={{
            backgroundColor: 'rgba(242, 139, 130, 0.15)',
            border: '1px solid #f28b82',
            borderRadius: '6px',
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            color: '#f28b82',
            fontSize: '14px',
          }}
        >
          <span>Could not load the projection{projection.error?.message ? `: ${projection.error.message}` : ''}</span>
          <button type="button" onClick={projection.retry} style={{ ...buttonStyle, borderColor: '#f28b82', color: '#f28b82' }}>
            Retry
          </button>
        </div>
      )}

      {status === 'ok' && result && meta && fmt && (
        <>
          {compact && activeMonth !== null ? (
            <MobileResults
              projection={projection}
              result={result}
              fmt={fmt}
              expanded={expanded}
              onToggle={toggle}
              onSelectCategory={setSelection}
              selectedMonth={activeMonth}
              onSelectMonth={selectMonth}
            />
          ) : (
            <>
              <div data-testid="projection-meta" style={{ ...mutedStyle, display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
                <span>
                  History: {meta.historyRange.from}–{meta.historyRange.to} ({meta.historyMonthsUsed} month
                  {meta.historyMonthsUsed === 1 ? '' : 's'})
                </span>
                <span>
                  Rates:{' '}
                  {rates.length === 0
                    ? 'none needed'
                    : rates.map(([c, r]) => `${c} ×${r.factor.toPrecision(4)} (${r.date ?? 'override'})`).join(', ')}
                </span>
                <span>Starting balance: {fmt(result.startingBalance)}</span>
              </div>

              {projection.scenarioInfo && (
                <div
                  data-testid="projection-scenario"
                  style={{
                    ...mutedStyle,
                    color: '#fdd663',
                    borderLeft: '3px solid #fbbc04',
                    backgroundColor: 'rgba(251, 188, 4, 0.08)',
                    padding: '6px 10px',
                  }}
                >
                  Scenario: {projection.scenarioInfo.name} · based on {projection.scenarioInfo.basedOn} ·{' '}
                  {projection.scenarioInfo.changes} changes
                </div>
              )}

              <NotesBlock notes={result.notes} />

              <MilestonesList result={result} fmt={fmt} />

              <ProjectionChart result={result} selectedMonth={activeMonth} onSelectMonth={selectMonth} height={compact ? 170 : 200} />
              <ProjectionTable result={result} expanded={expanded} onToggle={toggle} onSelectCategory={setSelection} selectedMonth={activeMonth} />
              <ProjectionLegend />

              {result.incomeReference !== null && result.warnings.some((w) => w.code === 'noIncome') && (
                <div style={mutedStyle}>Reference monthly income from history: {fmt(result.incomeReference)}</div>
              )}

              <BalanceNotes result={result} />
              <AccountNeedsSection result={result} />
              <WarningsSection result={result} fmt={fmt} />
            </>
          )}
          <OtherBreakdownDrawer
            selection={selection}
            monthLabel={monthLabel(result.months[0])}
            baseUrl={baseUrl}
            primaryCurrency={result.currency.code}
            primaryDecimals={result.currency.decimalPlaces}
            onClose={() => setSelection(null)}
          />
        </>
      )}
    </div>
  )
}
