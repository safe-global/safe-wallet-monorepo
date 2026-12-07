import type { QueueTxSecurityIssue, QueueTxTone } from './types'

/** Copy for the parts of the design that have no data source yet */
export const NOT_AVAILABLE = 'Not available yet'

export const TONE_CLASSES: Record<QueueTxTone, string> = {
  muted: 'text-muted-foreground',
  success: 'text-success-strong',
  warning: 'text-warning-strong',
  destructive: 'text-destructive',
}

/** The findings that need a look before signing: critical and warning, not info or passed checks */
export const blockingIssues = (issues: QueueTxSecurityIssue[]): QueueTxSecurityIssue[] =>
  issues.filter((issue) => issue.severity === 'critical' || issue.severity === 'warning')

/** A long hex value cut to fit a row; the JSON tab has it whole */
export const truncateHex = (value: string, max = 140): string =>
  value.length > max + 2 ? `${value.slice(0, max)}…` : value
