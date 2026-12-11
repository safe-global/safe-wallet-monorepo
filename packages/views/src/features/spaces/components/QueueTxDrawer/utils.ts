import { CircleAlert, ShieldAlert, ShieldCheck, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { QueueTxSeverity, QueueTxTone } from './types'

/** Copy for the parts of the design that have no data source yet */
export const NOT_AVAILABLE = 'Not available yet'

export const TONE_CLASSES: Record<QueueTxTone, string> = {
  muted: 'text-muted-foreground',
  success: 'text-success-strong',
  warning: 'text-warning-strong',
  destructive: 'text-destructive',
}

export const SEVERITY_STYLES: Record<QueueTxSeverity, { icon: LucideIcon; tone: string }> = {
  critical: { icon: ShieldAlert, tone: 'text-destructive' },
  warning: { icon: TriangleAlert, tone: 'text-warning-strong' },
  info: { icon: CircleAlert, tone: 'text-muted-foreground' },
  ok: { icon: ShieldCheck, tone: 'text-success-strong' },
}

/** A long hex value cut to fit a row; the JSON tab has it whole */
export const truncateHex = (value: string, max = 140): string =>
  value.length > max + 2 ? `${value.slice(0, max)}…` : value
