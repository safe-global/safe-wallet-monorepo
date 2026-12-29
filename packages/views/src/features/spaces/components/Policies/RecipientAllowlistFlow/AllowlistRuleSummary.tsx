import type { ReactElement, ReactNode } from 'react'
import { Card } from '@safe-global/views/components/ui/card'
import { Separator } from '@safe-global/views/components/ui/separator'
import {
  getReviewRecipientsLabel,
  REVIEW_TOKEN_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import {
  SummaryLine,
  SummaryRow,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SummaryRow'

type AllowlistRuleSummaryProps = {
  token: ReactNode
  /** The recipients the token can still be sent to, so the ones an edit removes are left out. */
  recipientCount: number
  /** The recipients, one per row. */
  children: ReactNode
  'data-testid'?: string
}

/** One token of the allowlist in the review, with its own recipients, as the form has one card per token. */
const AllowlistRuleSummary = ({
  token,
  recipientCount,
  children,
  'data-testid': testId,
}: AllowlistRuleSummaryProps): ReactElement => (
  <Card variant="muted" size="none" radius="lg" data-testid={testId}>
    <div className="flex flex-col p-4">
      <SummaryRow label={REVIEW_TOKEN_LABEL}>
        <SummaryLine>{token}</SummaryLine>
      </SummaryRow>

      <Separator className="my-3" />

      <SummaryRow label={getReviewRecipientsLabel(recipientCount)}>{children}</SummaryRow>
    </div>
  </Card>
)

export default AllowlistRuleSummary
