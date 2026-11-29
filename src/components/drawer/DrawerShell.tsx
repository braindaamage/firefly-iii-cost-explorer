import { useState, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useBreakpoint } from '../../hooks/useBreakpoint'

interface DrawerShellProps {
  /** True while the drawer should be open; false slides it out and unmounts it afterwards. */
  active: boolean
  title: string
  subtitle?: string
  footer?: ReactNode
  onClose: () => void
  children: ReactNode
}

/** Side drawer chrome: overlay, sliding panel, header with close button, Esc to close, optional footer. */
export function DrawerShell({ active, title, subtitle, footer, onClose, children }: DrawerShellProps) {
  const breakpoint = useBreakpoint()
  const isMobile = breakpoint === 'mobile'

  const [opened, setOpened] = useState(false)
  const [mounted, setMounted] = useState(active)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  if (active && !mounted) setMounted(true)
  const isOpen = active && opened

  useEffect(() => {
    if (!active) return
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setOpened(true))
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [active])

  useEffect(() => {
    if (isOpen && isMobile) {
      closeBtnRef.current?.focus()
    }
  }, [isOpen, isMobile])

  useEffect(() => {
    if (!mounted) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mounted, onClose])

  function handleTransitionEnd() {
    if (!isOpen) {
      setOpened(false)
      setMounted(false)
    }
  }

  if (!mounted) return null

  return (
    <>
      {!isMobile && (
        <div
          data-testid="drawer-overlay"
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            zIndex: 999,
            opacity: isOpen ? 1 : 0,
            transition: 'opacity 300ms ease',
          }}
        />
      )}

      <div
        data-testid="drawer-panel"
        onTransitionEnd={handleTransitionEnd}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          width: isMobile ? '100%' : '480px',
          height: '100vh',
          backgroundColor: '#1e1e1e',
          borderLeft: '1px solid #3c4043',
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 300ms ease',
          overflowY: 'auto',
        }}
      >
        <div style={{ padding: '20px', borderBottom: '1px solid #3c4043', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <h2 style={{ fontFamily: "'Roboto', sans-serif", fontWeight: 500, fontSize: '16px', color: '#e8eaed', margin: 0 }}>
                {title}
              </h2>
              {subtitle && (
                <p style={{ fontFamily: "'Roboto', sans-serif", fontSize: '12px', color: '#9aa0a6', margin: '4px 0 0' }}>
                  {subtitle}
                </p>
              )}
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#9aa0a6',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <div style={{ flex: 1 }}>{children}</div>

        {footer && (
          <div
            style={{
              padding: '16px 20px',
              borderTop: '1px solid #3c4043',
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: "'Roboto', sans-serif",
              fontSize: '14px',
              fontWeight: 500,
              flexShrink: 0,
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </>
  )
}
