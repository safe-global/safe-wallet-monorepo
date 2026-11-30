import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { Card } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import {
  SummaryLine,
  SummaryRow,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SummaryRow'
import AllowlistRuleSummary from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/AllowlistRuleSummary'
import {
  ALLOWLIST_GAP_APPROVALS,
  ALLOWLIST_GAP_DELEGATE_CALLS,
  ALLOWLIST_GAP_NATIVE,
  ALLOWLIST_GAPS_TITLE,
  REVIEW_ACCOUNT_LABEL,
  REVIEW_FALLBACK_ALLOW,
  REVIEW_FALLBACK_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { BlockedBadge } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/BlockedBadge'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { cn } from '@safe-global/views/utils/cn'
import TokenIcon from '@/components/common/TokenIcon'
import ChangeBadge from '../../AllowlistDrawer/components/ChangeBadge'
import { SafeAccountSummary } from '../../SafeAccountSelector/components/SafeAccountRow'
import RecipientIdentity from '../components/RecipientIdentity'
import type { AllowlistRuleDisplay } from '../utils/allowlistDisplay'
import type { InstalledFallback } from './ruleKind'

const ADDRESS_CLASS = 'flex min-w-0 items-center gap-2 text-sm leading-none font-medium'

type AllowlistPolicyDetailsProps = {
  safe: SafeAccountOption
  /** One per token, each with its own recipients. */
  rules: AllowlistRuleDisplay[]
  fallback?: InstalledFallback
  hasNativeRule: boolean
  isEdit?: boolean
}

const TokenLine = ({ token: { address, symbol, logoUri, change } }: Pick<AllowlistRuleDisplay, 'token'>) => (
  <span className="flex items-center gap-2" data-testid={`allowlist-review-token-${address}`}>
    <span className={cn('flex shrink-0', change === 'removed' && 'opacity-50')}>
      <TokenIcon logoUri={logoUri} tokenSymbol={symbol} size={24} />
    </span>
    <Typography
      variant="paragraph-small-medium"
      className={cn(change === 'removed' && 'text-muted-foreground opacity-50')}
    >
      {symbol}
    </Typography>
    {change && <ChangeBadge change={change} size="status" />}
  </span>
)

/** The account on its own card, then one card per token with the recipients it can be sent to. */
const AllowlistPolicyDetails = ({
  safe,
  rules,
  fallback,
  hasNativeRule,
  isEdit = false,
}: AllowlistPolicyDetailsProps): ReactElement => (
  <div className="flex flex-col gap-3" data-testid="allowlist-review-summary">
    <Card variant="muted" size="none" radius="lg">
      <div className="p-4">
        <SummaryRow label={REVIEW_ACCOUNT_LABEL}>
          <SafeAccountSummary account={safe} fitStats />
        </SummaryRow>
      </div>
    </Card>

    {rules.map(({ token, recipients }) => (
      <AllowlistRuleSummary
        key={token.address}
        token={<TokenLine token={token} />}
        recipientCount={recipients.filter(({ change }) => change !== 'removed').length}
        data-testid={`allowlist-review-rule-${token.address}`}
      >
        <div
          className={cn(
            'grid gap-y-3',
            isEdit ? 'grid-cols-[max-content_minmax(0,1fr)] gap-x-8' : 'grid-cols-2 gap-x-4',
          )}
          data-testid="allowlist-review-recipients"
        >
          {recipients.map(({ address, name, isInAddressBook, change }) => (
            <div key={address} className={ADDRESS_CLASS} data-testid={`allowlist-review-recipient-${address}`}>
              <span className={cn('flex min-w-0 flex-1 items-center gap-2', change === 'removed' && 'opacity-50')}>
                <RecipientIdentity address={address} name={name} isInAddressBook={isInAddressBook} />
              </span>
              {change && (
                <span className="ml-2 flex shrink-0">
                  <ChangeBadge change={change} size="status" />
                </span>
              )}
            </div>
          ))}
        </div>
      </AllowlistRuleSummary>
    ))}

    {fallback && (
      <Card variant="muted" size="none" radius="lg">
        <div className="p-4">
          <SummaryRow label={REVIEW_FALLBACK_LABEL}>
            <SummaryLine>
              {fallback === 'allow' ? (
                <Typography variant="paragraph-small" data-testid="allowlist-fallback">
                  {REVIEW_FALLBACK_ALLOW}
                </Typography>
              ) : (
                <BlockedBadge data-testid="allowlist-fallback" />
              )}
            </SummaryLine>
          </SummaryRow>
        </div>
      </Card>
    )}

    {fallback === 'allow' && (
      <StatusAlert
        tone="warning"
        title={ALLOWLIST_GAPS_TITLE}
        description={
          <ul className="list-disc pl-4">
            <li>{ALLOWLIST_GAP_APPROVALS}</li>
            {hasNativeRule && <li>{ALLOWLIST_GAP_NATIVE}</li>}
            <li>{ALLOWLIST_GAP_DELEGATE_CALLS}</li>
          </ul>
        }
        data-testid="allowlist-gaps"
      />
    )}
  </div>
)

export default AllowlistPolicyDetails
