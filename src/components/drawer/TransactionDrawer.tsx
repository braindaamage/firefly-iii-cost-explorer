import { useState } from 'react'
import { useTransactions } from '../../hooks/useTransactions'
import { useConfig } from '../../hooks/useConfig'
import { DrawerShell } from './DrawerShell'
import { formatCurrency, formatDate } from '../../lib/formatters'
import type { BreakdownRow } from '../../types/breakdown'
import type { FilterState, GroupBy } from '../../types/filters'
import type { Period } from '../../lib/period-utils'
import type { Transaction } from '../../api/types'

interface TransactionDrawerProps {
  row: BreakdownRow | null
  periods: Period[]
  filters: FilterState
  currencyCode: string
  onClose: () => void
}

interface PeriodSectionProps {
  period: Period
  isExpanded: boolean
  onToggle: () => void
  periodTotal: number
  currencyCode: string
  groupBy: GroupBy
  itemId: string
  itemName: string
  baseUrl: string
}

export function TransactionLink({ tx, baseUrl }: { tx: Pick<Transaction, 'id'>; baseUrl: string }) {
  return (
    <a
      href={`${baseUrl}/transactions/show/${tx.id}`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      aria-label="Open transaction in Firefly III"
      style={{
        color: '#9aa0a6',
        padding: '4px',
        display: 'flex',
        alignItems: 'center',
        flexShrink: 0,
        marginLeft: '8px',
        textDecoration: 'none',
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = '#8ab4f8' }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = '#9aa0a6' }}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" />
        <polyline points="15 3 21 3 21 9" />
        <line x1="10" y1="14" x2="21" y2="3" />
      </svg>
    </a>
  )
}

function SkeletonRows() {
  return (
    <div aria-label="Loading transactions" style={{ padding: '8px 0' }}>
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          style={{
            height: '56px',
            margin: '4px 20px',
            borderRadius: '4px',
            backgroundColor: '#2d2d2d',
            animation: 'pulse 1.5s ease-in-out infinite',
            animationDelay: `${i * 0.1}s`,
          }}
        />
      ))}
    </div>
  )
}

function PeriodSection({
  period,
  isExpanded,
  onToggle,
  periodTotal,
  currencyCode,
  groupBy,
  itemId,
  itemName,
  baseUrl,
}: PeriodSectionProps) {
  const { transactions, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useTransactions(
      groupBy,
      itemId,
      itemName,
      { start: period.start, end: period.end },
      isExpanded
    )

  return (
    <div>
      {/* Accordion header */}
      <button
        type="button"
        aria-label={period.label}
        onClick={onToggle}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 20px',
          cursor: 'pointer',
          backgroundColor: '#252525',
          border: 'none',
          borderBottom: '1px solid #3c4043',
          color: '#e8eaed',
          fontFamily: "'Roboto', sans-serif",
          textAlign: 'left',
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#2d2d2d' }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#252525' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
              transition: 'transform 150ms ease',
              flexShrink: 0,
            }}
            aria-hidden="true"
          >
            <path d="M9 18l6-6-6-6" />
          </svg>
          <span style={{ fontSize: '14px', fontWeight: 500 }}>{period.label}</span>
        </div>
        <span style={{ fontSize: '14px', color: '#9aa0a6' }}>
          {formatCurrency(periodTotal, currencyCode)}
        </span>
      </button>

      {/* Accordion content */}
      {isExpanded && (
        <div>
          {isLoading ? (
            <SkeletonRows />
          ) : transactions.length === 0 ? (
            <div
              style={{
                padding: '24px 20px',
                textAlign: 'center',
                fontFamily: "'Roboto', sans-serif",
                fontSize: '13px',
                color: '#9aa0a6',
              }}
            >
              No transactions found for this period.
            </div>
          ) : (
            <div>
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  style={{
                    padding: '12px 20px',
                    borderBottom: '1px solid #2d2d2d',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontFamily: "'Roboto', sans-serif",
                          fontSize: '12px',
                          color: '#9aa0a6',
                          marginBottom: '2px',
                        }}
                      >
                        {formatDate(tx.date)}
                      </div>
                      <div
                        style={{
                          fontFamily: "'Roboto', sans-serif",
                          fontSize: '14px',
                          color: '#e8eaed',
                          marginBottom: '4px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {tx.description}
                      </div>
                      <div
                        style={{
                          fontFamily: "'Roboto', sans-serif",
                          fontSize: '12px',
                          color: '#9aa0a6',
                        }}
                      >
                        {tx.sourceAccount} → {tx.destinationAccount}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0, marginLeft: '16px' }}>
                      <span
                        style={{
                          fontFamily: "'Roboto', sans-serif",
                          fontWeight: 500,
                          fontSize: '14px',
                          color: '#e8eaed',
                        }}
                      >
                        {formatCurrency(tx.amount, tx.currencyCode)}
                      </span>
                      <TransactionLink tx={tx} baseUrl={baseUrl} />
                    </div>
                  </div>
                </div>
              ))}

              {/* Load more / end */}
              <div style={{ padding: '12px 20px', textAlign: 'center' }}>
                {hasNextPage ? (
                  <button
                    type="button"
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    style={{
                      fontFamily: "'Roboto', sans-serif",
                      fontSize: '13px',
                      color: '#8ab4f8',
                      background: 'none',
                      border: '1px solid #3c4043',
                      borderRadius: '4px',
                      padding: '6px 16px',
                      cursor: isFetchingNextPage ? 'not-allowed' : 'pointer',
                      opacity: isFetchingNextPage ? 0.6 : 1,
                    }}
                  >
                    {isFetchingNextPage ? 'Loading...' : 'Load more transactions'}
                  </button>
                ) : (
                  <span
                    style={{
                      fontFamily: "'Roboto', sans-serif",
                      fontSize: '12px',
                      color: '#9aa0a6',
                    }}
                  >
                    All transactions loaded
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function TransactionDrawer({ row, periods, filters, currencyCode, onClose }: TransactionDrawerProps) {
  const { config } = useConfig()
  const baseUrl = config?.baseUrl ?? ''

  const [currentRow, setCurrentRow] = useState<BreakdownRow | null>(row)
  const [expandedPeriods, setExpandedPeriods] = useState<Set<number>>(new Set([0]))

  if (row !== null && row !== currentRow) {
    setCurrentRow(row)
    setExpandedPeriods(new Set([0]))
  }

  function togglePeriod(index: number) {
    setExpandedPeriods((prev) => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }

  if (!currentRow) return null

  // Derive subtitle from periods range
  const firstPeriod = periods[0]
  const lastPeriod = periods[periods.length - 1]
  const subtitle = firstPeriod && lastPeriod
    ? `${firstPeriod.label} – ${lastPeriod.label}`
    : ''

  return (
    <DrawerShell
      active={row !== null}
      title={`${currentRow.name} — Transactions`}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <>
          <span style={{ color: '#9aa0a6' }}>All periods total</span>
          <span style={{ color: '#e8eaed' }}>{formatCurrency(currentRow.total, currencyCode)}</span>
        </>
      }
    >
      {periods.map((period, index) => (
        <PeriodSection
          key={period.label}
          period={period}
          isExpanded={expandedPeriods.has(index)}
          onToggle={() => togglePeriod(index)}
          periodTotal={currentRow.values[period.label] ?? 0}
          currencyCode={currencyCode}
          groupBy={filters.groupBy}
          itemId={currentRow.id}
          itemName={currentRow.name}
          baseUrl={baseUrl}
        />
      ))}
    </DrawerShell>
  )
}
