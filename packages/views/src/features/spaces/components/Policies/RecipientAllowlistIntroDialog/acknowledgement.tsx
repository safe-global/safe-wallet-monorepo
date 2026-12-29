import type { ReactElement } from 'react'
import { X } from 'lucide-react'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Typography } from '@safe-global/views/components/ui/typography'
import type { PolicyIntroAcknowledgement } from '@safe-global/views/features/spaces/components/Policies/PolicyIntroDialog'
import { BlockedBadge } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/BlockedBadge'
import { REVIEW_FALLBACK_LABEL } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

const ConsequenceRow = ({
  title,
  detail,
  badge,
}: {
  title: string
  detail?: string
  badge: ReactElement
}): ReactElement => (
  <div className="flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2">
    <div className="flex flex-col">
      <Typography variant="paragraph-small-medium">{title}</Typography>
      {detail && (
        <Typography variant="paragraph-mini" color="muted">
          {detail}
        </Typography>
      )}
    </div>
    {badge}
  </div>
)

export const RECIPIENT_ALLOWLIST_ACKNOWLEDGEMENT: PolicyIntroAcknowledgement = {
  summary: (
    <div className="flex flex-col gap-2">
      <ConsequenceRow title={REVIEW_FALLBACK_LABEL} badge={<BlockedBadge />} />
      <ConsequenceRow
        title="Signing messages"
        detail="Offchain and onchain"
        badge={
          <Badge variant="destructive" size="status" shape="status">
            <X aria-hidden />
            Not possible
          </Badge>
        }
      />
    </div>
  ),
  label: (
    <>
      I understand that anything not allowed will be blocked and that this Safe account can no longer sign messages.{' '}
      <ExternalLink noIcon href={HelpCenterArticle.POLICIES} onClick={(event) => event.stopPropagation()}>
        Learn more
      </ExternalLink>
    </>
  ),
}
