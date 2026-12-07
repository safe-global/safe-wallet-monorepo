import type { ReactElement } from 'react'
import { ChevronRight, ShieldAlert, TriangleAlert } from 'lucide-react'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { cn } from '@safe-global/views/utils/cn'
import type { QueueTxSecurityIssue } from '../../types'
import { blockingIssues } from '../../utils'

type SecurityBannerProps = {
  /** Most severe first */
  issues: QueueTxSecurityIssue[]
  onReview: () => void
}

const TONES = {
  critical: { icon: ShieldAlert, surface: 'border-destructive/30 bg-destructive/10', ink: 'text-destructive' },
  warning: { icon: TriangleAlert, surface: 'border-warning-accent/30 bg-warning-subtle', ink: 'text-warning-strong' },
} as const

/**
 * The worst security finding on one line above Summary. The whole bar opens Security, where each finding is explained.
 * Info never shows here.
 */
const SecurityBanner = ({ issues, onReview }: SecurityBannerProps): ReactElement | null => {
  const shown = blockingIssues(issues)
  if (shown.length === 0) return null
  const [worst] = shown
  const more = shown.length - 1
  const { icon: Icon, surface, ink } = TONES[worst.severity === 'critical' ? 'critical' : 'warning']
  return (
    <button
      type="button"
      data-testid="queue-tx-security-banner"
      onClick={onReview}
      className={cn(
        'group/banner flex w-full cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-left',
        'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        surface,
      )}
    >
      <Icon className={cn('size-4 shrink-0', ink)} strokeWidth={ICON_STROKE} aria-hidden="true" />
      <span className="flex min-w-0 flex-1 items-baseline gap-1 text-sm">
        <span className="min-w-0 truncate font-medium">{worst.title}</span>
        {more > 0 && <span className="shrink-0 text-muted-foreground">· +{more} more</span>}
      </span>
      <span className={cn('flex shrink-0 items-center gap-0.5 text-sm font-medium', ink)}>
        Review security
        <ChevronRight className="size-4 transition-transform group-hover/banner:translate-x-0.5" aria-hidden="true" />
      </span>
    </button>
  )
}

export default SecurityBanner
