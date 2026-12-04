import { useEffect, useState, type ReactElement, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'

const TRIGGER = 'button[aria-label], a[aria-label]'
const DELAY_MS = 400

type Tip = { label: string; x: number; y: number }

/** True when the control already shows its own tooltip, or has visible text that names it. */
const isLabelledAlready = (el: Element): boolean =>
  !!el.closest('[data-slot="tooltip-trigger"]') || (el.textContent ?? '').trim().length > 2

/**
 * One tooltip for every icon button in the app bar, read from its aria-label, so the production
 * tools in the bar need no change.
 */
export const BarTooltips = ({ barRef }: { barRef: RefObject<HTMLElement | null> }): ReactElement | null => {
  const [tip, setTip] = useState<Tip | null>(null)

  useEffect(() => {
    const bar = barRef.current
    if (!bar) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let current: Element | null = null

    const hide = () => {
      clearTimeout(timer)
      current = null
      setTip(null)
    }
    const show = (event: Event) => {
      const el = (event.target as Element | null)?.closest(TRIGGER)
      if (el === current) return
      hide()
      if (!el || !bar.contains(el) || isLabelledAlready(el)) return
      current = el
      timer = setTimeout(() => {
        const box = el.getBoundingClientRect()
        setTip({ label: el.getAttribute('aria-label') ?? '', x: box.left + box.width / 2, y: box.bottom + 6 })
      }, DELAY_MS)
    }

    bar.addEventListener('pointerover', show)
    bar.addEventListener('focusin', show)
    bar.addEventListener('pointerleave', hide)
    bar.addEventListener('focusout', hide)
    bar.addEventListener('pointerdown', hide)
    return () => {
      hide()
      bar.removeEventListener('pointerover', show)
      bar.removeEventListener('focusin', show)
      bar.removeEventListener('pointerleave', hide)
      bar.removeEventListener('focusout', hide)
      bar.removeEventListener('pointerdown', hide)
    }
  }, [barRef])

  if (!tip) return null
  return createPortal(
    <div
      role="tooltip"
      className={cn(
        'pointer-events-none fixed z-[var(--z-overlay)] -translate-x-1/2 rounded-md px-2 py-1 text-xs whitespace-nowrap',
        css.floatingTip,
      )}
      style={{ left: tip.x, top: tip.y }}
      data-testid="unified-bar-tooltip"
    >
      {tip.label}
    </div>,
    document.body,
  )
}
