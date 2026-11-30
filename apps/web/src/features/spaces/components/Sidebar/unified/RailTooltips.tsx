import { useEffect, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'

const DELAY_MS = 250

type Tip = { title: string; detail?: string; x: number; y: number }

/**
 * On the folded rail, a tooltip beside any row marked `data-rail-tip` ("Title\nDetail"), so avatars say whose they are.
 * Mounted only while the rail shows.
 */
export const RailTooltips = (): ReactElement | null => {
  const [tip, setTip] = useState<Tip | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let current: Element | null = null

    const hide = () => {
      clearTimeout(timer)
      current = null
      setTip(null)
    }
    const show = (event: Event) => {
      const el = (event.target as Element | null)?.closest('[data-rail-tip]') ?? null
      if (el === current) return
      hide()
      if (!el) return
      current = el
      timer = setTimeout(() => {
        const box = el.getBoundingClientRect()
        const [title, detail] = (el.getAttribute('data-rail-tip') ?? '').split('\n')
        setTip({ title, detail, x: box.right + 10, y: box.top + box.height / 2 })
      }, DELAY_MS)
    }

    document.addEventListener('pointerover', show)
    document.addEventListener('focusin', show)
    document.addEventListener('pointerdown', hide)
    return () => {
      hide()
      document.removeEventListener('pointerover', show)
      document.removeEventListener('focusin', show)
      document.removeEventListener('pointerdown', hide)
    }
  }, [])

  if (!tip) return null
  return createPortal(
    <div
      role="tooltip"
      className={cn(
        'pointer-events-none fixed z-[var(--z-overlay)] flex -translate-y-1/2 flex-col rounded-md px-2 py-1 text-xs whitespace-nowrap',
        css.floatingTip,
      )}
      style={{ left: tip.x, top: tip.y }}
      data-testid="unified-rail-tooltip"
    >
      <span className="font-medium">{tip.title}</span>
      {tip.detail && <span className="opacity-70">{tip.detail}</span>}
    </div>,
    document.body,
  )
}
