import { cloneElement } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SpendingTrendChart, accumulateData, CustomTooltip, TOOLTIP_Z_INDEX } from './SpendingTrendChart'

vi.mock('../../hooks/useBreakpoint', () => ({
  useBreakpoint: () => 'desktop',
}))

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts')
  return {
    ...actual,
    // Tamaño fijo: en jsdom no hay layout y, a 0×0, recharts no monta los hijos del chart.
    ResponsiveContainer: ({ children }: { children: React.ReactElement<{ width?: number; height?: number }> }) =>
      cloneElement(children, { width: 800, height: 400 }),
    // recharts 3 no monta el wrapper del tooltip hasta que hay hover (y en jsdom no lo hay):
    // stub que expone el wrapperStyle recibido para poder comprobar el z-index.
    Tooltip: ({ wrapperStyle }: { wrapperStyle?: React.CSSProperties }) => (
      <div data-testid="tooltip-stub" data-z-index={String(wrapperStyle?.zIndex ?? '')} />
    ),
  }
})
import type { ChartDataPoint, SeriesData } from '../../hooks/useDashboardData'

const mockSeries: SeriesData[] = [
  { id: '1', name: 'Groceries', color: '#4285f4' },
  { id: '2', name: 'Transport', color: '#34a853' },
]

const mockData: ChartDataPoint[] = [
  { period: 'Jan 2026', Groceries: 500, Transport: 200 },
  { period: 'Feb 2026', Groceries: 700, Transport: 300 },
  { period: 'Mar 2026', Groceries: 400, Transport: 100 },
]

const defaultProps = {
  data: mockData,
  series: mockSeries,
  currencyCode: 'EUR',
  isLoading: false,
  cumulative: false,
}

describe('SpendingTrendChart', () => {
  it('renders chart container with correct height', () => {
    const { container } = render(<SpendingTrendChart {...defaultProps} />)
    const chartWrapper = container.firstChild as HTMLElement
    expect(chartWrapper.style.height).toBe('400px')
  })

  it('shows loading skeleton when isLoading is true', () => {
    render(<SpendingTrendChart {...defaultProps} isLoading={true} />)
    expect(screen.getByLabelText('Loading chart')).toBeInTheDocument()
  })

  it('shows empty state when data is empty', () => {
    render(<SpendingTrendChart {...defaultProps} data={[]} />)
    expect(screen.getByLabelText('No data')).toBeInTheDocument()
    expect(
      screen.getByText(
        'No expenses found for the selected period and filters.'
      )
    ).toBeInTheDocument()
  })

  it('shows empty state when series is empty', () => {
    render(<SpendingTrendChart {...defaultProps} series={[]} />)
    expect(screen.getByLabelText('No data')).toBeInTheDocument()
  })

  it('renders chart container when data is present', () => {
    const { container } = render(<SpendingTrendChart {...defaultProps} />)
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper.style.height).toBe('400px')
    expect(screen.queryByLabelText('Loading chart')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('No data')).not.toBeInTheDocument()
  })
})

describe('accumulateData', () => {
  it('accumulates values across periods', () => {
    const data: ChartDataPoint[] = [
      { period: 'Jan', Groceries: 100, Transport: 50 },
      { period: 'Feb', Groceries: 200, Transport: 100 },
      { period: 'Mar', Groceries: 150, Transport: 75 },
    ]
    const result = accumulateData(data, mockSeries)
    expect(result[0]['Groceries']).toBe(100)
    expect(result[1]['Groceries']).toBe(300)
    expect(result[2]['Groceries']).toBe(450)
    expect(result[0]['Transport']).toBe(50)
    expect(result[1]['Transport']).toBe(150)
    expect(result[2]['Transport']).toBe(225)
  })

  it('handles missing values as zero in accumulation', () => {
    const data: ChartDataPoint[] = [
      { period: 'Jan', Groceries: 100 },
      { period: 'Feb', Groceries: 200 },
    ]
    const series: SeriesData[] = [
      { id: '1', name: 'Groceries', color: '#4285f4' },
      { id: '2', name: 'Transport', color: '#34a853' },
    ]
    const result = accumulateData(data, series)
    expect(result[0]['Transport']).toBe(0)
    expect(result[1]['Transport']).toBe(0)
  })

  it('preserves period labels', () => {
    const result = accumulateData(mockData, mockSeries)
    expect(result[0].period).toBe('Jan 2026')
    expect(result[1].period).toBe('Feb 2026')
    expect(result[2].period).toBe('Mar 2026')
  })
})

describe('tooltip', () => {
  const payload = [
    { name: 'Groceries', value: 500, color: '#4285f4' },
    { name: 'Transport', value: 0, color: '#34a853' },
    { name: 'Rent', value: 1000, color: '#fbbc04' },
  ]

  it('hides categories with a zero amount in the period', () => {
    render(<CustomTooltip active payload={payload} label="Jan 2026" currencyCode="EUR" />)
    expect(screen.getByText('Groceries:')).toBeInTheDocument()
    expect(screen.getByText('Rent:')).toBeInTheDocument()
    expect(screen.queryByText('Transport:')).not.toBeInTheDocument()
  })

  it('keeps the total over all categories', () => {
    render(<CustomTooltip active payload={payload} label="Jan 2026" currencyCode="EUR" />)
    expect(screen.getByText(/^Total:/)).toHaveTextContent('1,500.00')
  })

  it('still renders label and total when every category is zero', () => {
    const zeros = payload.map((p) => ({ ...p, value: 0 }))
    render(<CustomTooltip active payload={zeros} label="Nov 2026" currencyCode="EUR" />)
    expect(screen.getByText('Nov 2026')).toBeInTheDocument()
    expect(screen.getByText(/^Total:/)).toBeInTheDocument()
    expect(screen.queryByText('Groceries:')).not.toBeInTheDocument()
  })

  it('stacks above the BreakdownTable sticky layers and below the drawer', () => {
    // BreakdownTable: columna congelada 2, thead 3, esquina 4; overlay de refetch 10;
    // TransactionDrawer 999/1000.
    expect(TOOLTIP_Z_INDEX).toBeGreaterThan(10)
    expect(TOOLTIP_Z_INDEX).toBeLessThan(999)
  })

  it('applies the z-index to the recharts tooltip wrapper', () => {
    render(<SpendingTrendChart {...defaultProps} />)
    expect(screen.getByTestId('tooltip-stub')).toHaveAttribute('data-z-index', String(TOOLTIP_Z_INDEX))
  })
})
