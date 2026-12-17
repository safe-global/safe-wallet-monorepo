import type { ReactElement } from 'react'
import { ChevronRight } from 'lucide-react'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { cn } from '@safe-global/views/utils/cn'
import type { QueueTxSecurityIssue } from '../../types'
import { SEVERITY_STYLES } from '../../utils'

const SURFACES = {
  critical: 'border-destructive/30 bg-destructive/10',
  warning: 'border-warning-accent/30 bg-warning-subtle',
} as const

const SecurityBanner = ({
  issues,
  onReview,
}: {
  issues: QueueTxSecurityIssue[]
  onReview: () => void
}): ReactElement | null => {
  const blocking = issues.filter((issue) => issue.blocking)
  if (blocking.length === 0) {
    return null
  }
  const [worst] = blocking
  const severity = worst.severity === 'critical' ? 'critical' : 'warning'
  const { icon: Icon, tone } = SEVERITY_STYLES[severity]
  return (
    <div className="shrink-0 px-6 pb-3">
      <button
        type="button"
        data-testid="queue-tx-security-banner"
        onClick={onReview}
        className={cn(
          'group/banner flex w-full cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-left',
          'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
          SURFACES[severity],
        )}
      >
        <Icon className={cn('size-4 shrink-0', tone)} strokeWidth={ICON_STROKE} aria-hidden="true" />
        <span className="flex min-w-0 flex-1 items-baseline gap-1 text-sm">
          <span className="min-w-0 truncate font-medium">{worst.title}</span>
          {blocking.length > 1 && <span className="shrink-0 text-muted-foreground">· +{blocking.length - 1} more</span>}
        </span>
        <span className={cn('flex shrink-0 items-center gap-0.5 text-sm font-medium', tone)}>
          Review
          <ChevronRight className="size-4 transition-transform group-hover/banner:translate-x-0.5" aria-hidden="true" />
        </span>
      </button>
    </div>
  )
}

export default SecurityBanner
