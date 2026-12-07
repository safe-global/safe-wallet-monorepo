import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { Button } from '@safe-global/views/components/ui/button'
import type { QueueTxSecurityIssue } from '../../types'
import { blockingIssues } from '../../utils'

type SecurityBannerProps = {
  /** Most severe first */
  issues: QueueTxSecurityIssue[]
  onReview: () => void
}

/** The worst security finding above Summary, with a way to the Security section. Info never shows here. */
const SecurityBanner = ({ issues, onReview }: SecurityBannerProps): ReactElement | null => {
  const shown = blockingIssues(issues)
  if (shown.length === 0) return null
  const [worst] = shown
  const more = shown.length - 1
  return (
    <StatusAlert
      data-testid="queue-tx-security-banner"
      tone={worst.severity === 'critical' ? 'error' : 'warning'}
      title={more > 0 ? `${worst.title} · +${more} more` : worst.title}
      description={
        // Below the text, so the text keeps the banner's full width
        <span className="flex flex-col items-start gap-3">
          {worst.description}
          <Button variant="outline" size="sm" onClick={onReview}>
            Review security
          </Button>
        </span>
      }
    />
  )
}

export default SecurityBanner
