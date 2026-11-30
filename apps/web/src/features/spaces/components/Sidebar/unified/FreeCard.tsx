import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { Shell } from './useShell'

const COUNT_UP_MS = 900
const TICK_MS = 4000

/** Made up: lifetime totals for the Safes on show. */
const TRANSACTIONS = 1_459
const MOVED = 129_494_949

const isReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Counts up to `target` on mount, then keeps adding `perTick` every few seconds, like a live counter. */
const useRunningTotal = (target: number, perTick: number): number => {
  const [value, setValue] = useState(target)
  const isFirstRun = useRef(true)

  useEffect(() => {
    if (isReducedMotion()) {
      setValue(target)
      return
    }
    let frame = 0
    if (isFirstRun.current) {
      isFirstRun.current = false
      const start = performance.now()
      const step = (now: number) => {
        const progress = Math.min((now - start) / COUNT_UP_MS, 1)
        setValue(Math.round(target * (1 - (1 - progress) ** 3)))
        if (progress < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    const tick = setInterval(() => setValue((current) => current + perTick), TICK_MS)
    return () => {
      cancelAnimationFrame(frame)
      clearInterval(tick)
    }
  }, [target, perTick])

  return value
}

/** Free's own card: a running count of what these Safes have done. Always there, no dismiss. */
export const FreeCard = ({ shell }: { shell: Shell }): ReactElement => {
  const safeCount = shell.workspace.safes.length
  const transactions = useRunningTotal(TRANSACTIONS, 1)
  const moved = useRunningTotal(MOVED, 1_250)
  const stats = [
    { value: safeCount.toLocaleString('en-US'), label: safeCount === 1 ? 'Safe' : 'Safes' },
    { value: transactions.toLocaleString('en-US'), label: 'transactions' },
    { value: `$${moved.toLocaleString('en-US')}`, label: 'moved' },
  ]

  return (
    <section
      aria-label="Safe and free"
      className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3 text-xs"
      data-testid="unified-footer-card-free"
    >
      <p className="text-[13px] font-semibold">Safe and free</p>
      <ul className="flex flex-col gap-0.5">
        {stats.map(({ value, label }) => (
          <li key={label} className="flex items-baseline gap-1.5">
            <span className="font-mono text-[12px] font-medium tabular-nums">{value}</span>
            <span className="text-[11px] text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] leading-4 text-muted-foreground">Self custody, built in Berlin ❤️</p>
    </section>
  )
}
