const BLOCK = '#2d2d2d'
const LINE = '#3c4043'
const MONTHS = 6
const LABEL_WIDTHS = [90, 120, 100, 130, 110, 70, 60, 80, 120, 124]

/** Pulsing block with the same look as the other skeletons of the app (ForecastCard, BreakdownTable). */
function Block({ delay = 0, style }: { delay?: number; style?: React.CSSProperties }) {
  return (
    <div
      data-skeleton-block
      style={{
        backgroundColor: BLOCK,
        borderRadius: '4px',
        animation: 'pulse 1.5s ease-in-out infinite',
        animationDelay: `${(delay * 0.1).toFixed(1)}s`,
        ...style,
      }}
    />
  )
}

function DesktopSkeleton() {
  const rows = Array.from({ length: 9 }, (_, i) => i)
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <Block style={{ height: '12px', width: '85%' }} />
        <Block delay={1} style={{ height: '12px', width: '60%' }} />
      </div>
      <Block delay={2} style={{ height: '30px' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxWidth: '460px' }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
            <Block delay={i + 3} style={{ height: '12px', width: `${[140, 170, 120][i]}px` }} />
            <Block delay={i + 3} style={{ height: '12px', width: '90px' }} />
          </div>
        ))}
      </div>
      <Block delay={6} style={{ height: '200px' }} />
      <div style={{ border: `1px solid ${LINE}`, borderRadius: '6px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {rows.map((i) => (
          <div key={i} style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <Block delay={i} style={{ height: '12px', width: '170px', flex: '0 0 170px' }} />
            {Array.from({ length: MONTHS }, (_, c) => (
              <Block key={c} delay={i} style={{ height: '12px', flex: '1 1 0%', minWidth: '40px' }} />
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

function MobileSkeleton() {
  return (
    <>
      <Block style={{ height: '42px', borderRadius: '8px' }} />
      <Block delay={1} style={{ height: '170px' }} />
      <div style={{ display: 'flex', gap: '6px', overflow: 'hidden' }}>
        {Array.from({ length: MONTHS }, (_, i) => (
          <Block key={i} delay={i} style={{ flex: '0 0 78px', height: '52px', borderRadius: '8px' }} />
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 2px', borderBottom: '1px solid #2a2b2e' }}>
            <Block delay={i} style={{ height: '12px', width: `${LABEL_WIDTHS[i % LABEL_WIDTHS.length]}px` }} />
            <Block delay={i} style={{ height: '12px', width: '72px' }} />
          </div>
        ))}
      </div>
    </>
  )
}

/** Loading placeholder with the shape of the card: meta, scenario, milestones, chart and table (desktop) or strip and list (mobile). */
export function ProjectionSkeleton({ mobile }: { mobile: boolean }) {
  return (
    <div data-testid="projection-skeleton" aria-busy="true" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {mobile ? <MobileSkeleton /> : <DesktopSkeleton />}
    </div>
  )
}
