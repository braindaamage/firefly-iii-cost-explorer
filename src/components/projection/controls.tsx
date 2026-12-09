import { useState } from 'react'
import { buttonStyle, fontFamily } from './shared'

export function GearIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.14,12.94c0.04-0.3,0.06-0.61,0.06-0.94c0-0.32-0.02-0.64-0.07-0.94l2.03-1.58c0.18-0.14,0.23-0.41,0.12-0.61l-1.92-3.32c-0.12-0.22-0.37-0.29-0.59-0.22l-2.39,0.96c-0.5-0.38-1.03-0.7-1.62-0.94L14.4,2.81c-0.04-0.24-0.24-0.41-0.48-0.41h-3.84c-0.24,0-0.43,0.17-0.47,0.41L9.25,5.35C8.66,5.59,8.12,5.92,7.63,6.29L5.24,5.33c-0.22-0.08-0.47,0-0.59,0.22L2.74,8.87C2.62,9.08,2.66,9.34,2.86,9.48l2.03,1.58C4.84,11.36,4.8,11.69,4.8,12s0.02,0.64,0.07,0.94l-2.03,1.58c-0.18,0.14-0.23,0.41-0.12,0.61l1.92,3.32c0.12,0.22,0.37,0.29,0.59,0.22l2.39-0.96c0.5,0.38,1.03,0.7,1.62,0.94l0.36,2.54c0.05,0.24,0.24,0.41,0.48,0.41h3.84c0.24,0,0.44-0.17,0.47-0.41l0.36-2.54c0.59-0.24,1.13-0.56,1.62-0.94l2.39,0.96c0.22,0.08,0.47,0,0.59-0.22l1.92-3.32c0.12-0.22,0.07-0.47-0.12-0.61L19.14,12.94z M12,15.6c-1.98,0-3.6-1.62-3.6-3.6s1.62-3.6,3.6-3.6s3.6,1.62,3.6,3.6S13.98,15.6,12,15.6z" />
    </svg>
  )
}

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: T[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} style={{ display: 'inline-flex' }}>
      {options.map((opt, i) => {
        const active = opt === value
        return (
          <button
            key={String(opt)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt)}
            style={{
              ...buttonStyle,
              padding: '4px 10px',
              borderRadius: i === 0 ? '4px 0 0 4px' : i === options.length - 1 ? '0 4px 4px 0' : 0,
              marginLeft: i === 0 ? 0 : '-1px',
              backgroundColor: active ? '#8ab4f833' : 'transparent',
              color: active ? '#8ab4f8' : '#e8eaed',
              borderColor: active ? '#8ab4f8' : '#3c4043',
              position: active ? 'relative' : 'static',
            }}
          >
            {opt}
          </button>
        )
      })}
    </div>
  )
}

export function HorizonInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  // Local draft so the field can be cleared while typing; it resyncs when the value changes elsewhere.
  const [text, setText] = useState(String(value))
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    setText(String(value))
  }
  return (
    <input
      type="number"
      min={1}
      max={60}
      aria-label="Horizon months"
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const n = Number(e.target.value)
        if (e.target.value !== '' && Number.isInteger(n) && n >= 1 && n <= 60) onChange(n)
      }}
      onBlur={() => setText(String(value))}
      style={{
        width: '60px',
        backgroundColor: '#121212',
        color: '#e8eaed',
        border: '1px solid #3c4043',
        borderRadius: '4px',
        padding: '4px 6px',
        fontFamily,
        fontSize: '13px',
      }}
    />
  )
}

