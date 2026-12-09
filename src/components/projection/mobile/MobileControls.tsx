import { useEffect, useRef, useState } from 'react'
import type { UseProjectionResult } from '../../../hooks/useProjection'
import { GearIcon, Segmented } from '../controls'
import { HORIZON_PRESETS, RANGE_MODES, buttonStyle, fontFamily, mutedStyle } from '../shared'

const selectStyle: React.CSSProperties = { ...buttonStyle, backgroundColor: '#1e1e1e', minWidth: 0, maxWidth: '100%', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }

/**
 * Controls of the card on a phone: scenario and horizon on one row; Range, Settings and Export CSV
 * in a menu opened by «⋯». Same handlers and aria-labels as the desktop controls.
 */
export function MobileControls({
  projection,
  hasResult,
  showSettings,
  onToggleSettings,
  onExport,
}: {
  projection: UseProjectionResult
  hasResult: boolean
  showSettings: boolean
  onToggleSettings: () => void
  onExport: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const { configReady, configError } = projection

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  // Any horizon is valid in the engine (1–60): keep the current one in the list even if it is not a preset.
  const horizons = HORIZON_PRESETS.includes(projection.horizonMonths)
    ? HORIZON_PRESETS
    : [...HORIZON_PRESETS, projection.horizonMonths].sort((a, b) => a - b)

  const menuItem: React.CSSProperties = { ...buttonStyle, width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px' }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 500, color: '#e8eaed', fontFamily, flex: '1 1 auto' }}>Cash flow projection</h2>
        <div ref={menuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            aria-label="More options"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            style={{ ...buttonStyle, padding: '2px 12px', fontSize: '18px', lineHeight: 1.2 }}
          >
            ⋯
          </button>
          {menuOpen && (
            <div
              data-testid="projection-more-menu"
              style={{
                position: 'absolute',
                right: 0,
                top: 'calc(100% + 4px)',
                zIndex: 30,
                backgroundColor: '#232427',
                border: '1px solid #3c4043',
                borderRadius: '8px',
                padding: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                minWidth: '200px',
              }}
            >
              <div style={{ ...mutedStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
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
                onClick={() => {
                  setMenuOpen(false)
                  onToggleSettings()
                }}
                style={{ ...menuItem, opacity: configReady ? 1 : 0.4, cursor: configReady ? 'pointer' : 'not-allowed' }}
              >
                <GearIcon /> Settings
              </button>
              <button
                type="button"
                disabled={!hasResult}
                onClick={() => {
                  setMenuOpen(false)
                  onExport()
                }}
                style={{ ...menuItem, opacity: hasResult ? 1 : 0.5 }}
              >
                Export CSV
              </button>
            </div>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <select
          aria-label="Scenario"
          value={projection.scenario}
          onChange={(e) => projection.setScenario(e.target.value)}
          style={{ ...selectStyle, flex: '1 1 0%' }}
        >
          <option value="base">Base</option>
          {projection.scenarios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Horizon months"
          value={projection.horizonMonths}
          onChange={(e) => projection.setHorizonMonths(Number(e.target.value))}
          style={{ ...selectStyle, flex: '0 0 auto' }}
        >
          {horizons.map((h) => (
            <option key={h} value={h}>
              {h} months
            </option>
          ))}
        </select>
      </div>
    </>
  )
}
