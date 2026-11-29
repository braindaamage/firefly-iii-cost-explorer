export interface WarningChipProps {
  label: string
  title?: string
  testId?: string
}

export function WarningChip({ label, title, testId }: WarningChipProps) {
  return (
    <span
      data-testid={testId ?? 'warning-chip'}
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: '12px',
        backgroundColor: '#3c2e0033',
        color: '#f9ab00',
        fontSize: '12px',
        fontWeight: 500,
        fontFamily: "'Roboto', sans-serif",
        cursor: title ? 'help' : 'default',
      }}
    >
      ⚠ {label}
    </span>
  )
}
