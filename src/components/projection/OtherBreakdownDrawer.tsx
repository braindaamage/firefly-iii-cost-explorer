import { useState } from 'react'
import type { RowBreakdownCategory } from 'firefly-cashflow-engine'
import { formatCurrency } from '../../lib/format-currency'
import { formatCurrency as formatMoney, formatDate } from '../../lib/formatters'
import { DrawerShell } from '../drawer/DrawerShell'
import { TransactionLink } from '../drawer/TransactionDrawer'

export interface OtherBreakdownSelection {
  /** Label of the broken-down row (Other outflows / Other income). */
  rowLabel: string
  category: RowBreakdownCategory
}

interface OtherBreakdownDrawerProps {
  selection: OtherBreakdownSelection | null
  /** Current month label, e.g. `Nov 26`. */
  monthLabel: string
  baseUrl: string
  primaryCurrency: string
  primaryDecimals: number
  onClose: () => void
}

const font = "'Roboto', sans-serif"

/** Side drawer with the exact transactions behind one category of Other outflows / Other income. */
export function OtherBreakdownDrawer({
  selection,
  monthLabel,
  baseUrl,
  primaryCurrency,
  primaryDecimals,
  onClose,
}: OtherBreakdownDrawerProps) {
  // Keep the last selection while the drawer slides out.
  const [current, setCurrent] = useState(selection)
  if (selection && selection !== current) setCurrent(selection)

  if (!current) return null
  const { rowLabel, category } = current
  const primary = (n: number) => formatCurrency(n, primaryCurrency, primaryDecimals)

  return (
    <DrawerShell
      active={selection !== null}
      title={`${rowLabel} · ${category.category} · ${monthLabel}`}
      subtitle={`${category.transactions.length} transaction${category.transactions.length === 1 ? '' : 's'}`}
      onClose={onClose}
      footer={
        <>
          <span style={{ color: '#9aa0a6' }}>Total</span>
          <span style={{ color: '#e8eaed' }}>{primary(category.actual)}</span>
        </>
      }
    >
      {category.transactions.map((tx) => (
        <div
          key={tx.journalId}
          data-testid="other-breakdown-transaction"
          style={{ padding: '12px 20px', borderBottom: '1px solid #2d2d2d', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: font, fontSize: '12px', color: '#9aa0a6', marginBottom: '2px' }}>{formatDate(tx.date)}</div>
            <div
              style={{ fontFamily: font, fontSize: '14px', color: '#e8eaed', marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {tx.description}
            </div>
            {tx.accountName && <div style={{ fontFamily: font, fontSize: '12px', color: '#9aa0a6' }}>{tx.accountName}</div>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0, marginLeft: '16px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: font, fontWeight: 500, fontSize: '14px', color: '#e8eaed' }}>{formatMoney(tx.amount, tx.currency)}</div>
              {tx.currency !== primaryCurrency && (
                <div style={{ fontFamily: font, fontSize: '12px', color: '#9aa0a6' }}>{primary(tx.amountPrimary)}</div>
              )}
            </div>
            <TransactionLink tx={{ id: tx.groupId }} baseUrl={baseUrl} />
          </div>
        </div>
      ))}
    </DrawerShell>
  )
}
