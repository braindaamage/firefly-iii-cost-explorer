import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CashflowConfigSchema } from 'firefly-cashflow-engine'
import type { AccountInput, BillInput, CashflowConfig, RangeMode } from 'firefly-cashflow-engine'
import { fetchCategories } from '../../api/categories'

export interface ProjectionSettingsPanelProps {
  baseUrl: string
  token: string
  config: CashflowConfig
  accounts: AccountInput[]
  bills: BillInput[]
  onSave: (config: CashflowConfig) => Promise<void>
  onClose: () => void
}

const fontFamily = "'Roboto', sans-serif"

const panelStyle: React.CSSProperties = {
  backgroundColor: '#121212',
  border: '1px solid #3c4043',
  borderRadius: '6px',
  padding: '16px',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  fontFamily,
  color: '#e8eaed',
  fontSize: '13px',
}

const labelStyle: React.CSSProperties = { color: '#9aa0a6', fontSize: '12px', fontWeight: 500 }

const inputStyle: React.CSSProperties = {
  backgroundColor: '#1e1e1e',
  color: '#e8eaed',
  border: '1px solid #3c4043',
  borderRadius: '4px',
  padding: '4px 8px',
  fontFamily,
  fontSize: '13px',
}

const buttonStyle: React.CSSProperties = {
  background: 'none',
  border: '1px solid #3c4043',
  borderRadius: '4px',
  color: '#e8eaed',
  cursor: 'pointer',
  padding: '4px 12px',
  fontFamily,
  fontSize: '13px',
}

function CategoryMultiSelect({
  legend,
  options,
  selected,
  onChange,
}: {
  legend: string
  options: string[]
  selected: string[]
  onChange: (next: string[]) => void
}) {
  // Keep stored categories that no longer exist in Firefly so they are not dropped silently.
  const all = useMemo(() => [...new Set([...options, ...selected])].sort((a, b) => a.localeCompare(b)), [options, selected])
  return (
    <fieldset style={{ border: 'none', padding: 0, margin: 0, minWidth: 0 }}>
      <legend style={labelStyle}>{legend}</legend>
      <div
        style={{
          maxHeight: '140px',
          overflowY: 'auto',
          border: '1px solid #3c4043',
          borderRadius: '4px',
          padding: '6px 8px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
          gap: '2px 12px',
        }}
      >
        {all.length === 0 && <span style={{ color: '#9aa0a6' }}>No categories</span>}
        {all.map((name) => (
          <label key={name} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={selected.includes(name)}
              onChange={(e) => onChange(e.target.checked ? [...selected, name] : selected.filter((c) => c !== name))}
            />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function ProjectionSettingsPanel({
  baseUrl,
  token,
  config,
  accounts,
  bills,
  onSave,
  onClose,
}: ProjectionSettingsPanelProps) {
  const [draft, setDraft] = useState<CashflowConfig>(config)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['categories', baseUrl],
    queryFn: () => fetchCategories(baseUrl, token),
    staleTime: 10 * 60_000,
    enabled: !!baseUrl && !!token,
  })
  const categoryNames = useMemo(() => (categoriesQuery.data ?? []).map((c) => c.name), [categoriesQuery.data])

  const liabilities = accounts.filter((a) => a.type === 'liabilities')

  function patch(p: Partial<CashflowConfig>) {
    setDraft((d) => ({ ...d, ...p }))
  }

  function updateLink(index: number, p: Partial<CashflowConfig['debtLinks'][number]>) {
    patch({ debtLinks: draft.debtLinks.map((l, i) => (i === index ? { ...l, ...p } : l)) })
  }

  async function handleSave() {
    const parsed = CashflowConfigSchema.safeParse(draft)
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '))
      return
    }
    setSaving(true)
    setError(null)
    try {
      // Start from the config that was read so fields the panel does not edit survive.
      await onSave({ ...config, ...parsed.data })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-label="Projection settings" data-testid="projection-settings" style={panelStyle}>
      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={labelStyle}>History months (1-24)</span>
          <input
            type="number"
            min={1}
            max={24}
            aria-label="History months"
            value={draft.historyMonths}
            onChange={(e) => patch({ historyMonths: Number(e.target.value) })}
            style={{ ...inputStyle, width: '80px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={labelStyle}>Default horizon months (1-60)</span>
          <input
            type="number"
            min={1}
            max={60}
            aria-label="Default horizon months"
            value={draft.horizonMonths}
            onChange={(e) => patch({ horizonMonths: Number(e.target.value) })}
            style={{ ...inputStyle, width: '80px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={labelStyle}>Income grace days (0-31)</span>
          <input
            type="number"
            min={0}
            max={31}
            aria-label="Income grace days"
            title="Days an overdue, unreceived occurrence of a repeating income still counts as pending (0 = none)"
            value={draft.incomeGraceDays}
            onChange={(e) => patch({ incomeGraceDays: Number(e.target.value) })}
            style={{ ...inputStyle, width: '80px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={labelStyle}>Default range mode</span>
          <select
            aria-label="Default range mode"
            value={draft.rangeMode}
            onChange={(e) => patch({ rangeMode: e.target.value as RangeMode })}
            style={inputStyle}
          >
            <option value="min">min</option>
            <option value="mid">mid</option>
            <option value="max">max</option>
          </select>
        </label>
      </div>

      <CategoryMultiSelect
        legend="Excluded categories"
        options={categoryNames}
        selected={draft.excludedCategories}
        onChange={(next) => patch({ excludedCategories: next })}
      />
      <CategoryMultiSelect
        legend="Subscription-only categories"
        options={categoryNames}
        selected={draft.subscriptionOnlyCategories}
        onChange={(next) => patch({ subscriptionOnlyCategories: next })}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <span style={labelStyle}>Debt links (liability ↔ subscription)</span>
        {draft.debtLinks.map((link, i) => (
          <div key={i} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              aria-label={`Liability ${i + 1}`}
              value={link.liabilityId}
              onChange={(e) => updateLink(i, { liabilityId: e.target.value })}
              style={inputStyle}
            >
              <option value="">Select liability…</option>
              {liabilities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <span aria-hidden="true">↔</span>
            <select
              aria-label={`Subscription ${i + 1}`}
              value={link.billId}
              onChange={(e) => updateLink(i, { billId: e.target.value })}
              style={inputStyle}
            >
              <option value="">Select subscription…</option>
              {bills.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label={`Remove debt link ${i + 1}`}
              onClick={() => patch({ debtLinks: draft.debtLinks.filter((_, j) => j !== i) })}
              style={buttonStyle}
            >
              Remove
            </button>
          </div>
        ))}
        <div>
          <button
            type="button"
            onClick={() => patch({ debtLinks: [...draft.debtLinks, { liabilityId: '', billId: '' }] })}
            style={buttonStyle}
          >
            Add debt link
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ color: '#f28b82' }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
        <button type="button" onClick={onClose} style={buttonStyle}>
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          style={{ ...buttonStyle, borderColor: '#8ab4f8', color: '#8ab4f8' }}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </section>
  )
}
