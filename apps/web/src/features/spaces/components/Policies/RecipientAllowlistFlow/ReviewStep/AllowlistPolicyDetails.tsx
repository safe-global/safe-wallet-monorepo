import type { ReactElement } from 'react'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { Card } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import {
  SummaryLine,
  SummaryRow,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SummaryRow'
import AllowlistRuleSummary from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/AllowlistRuleSummary'
import {
  REVIEW_ACCOUNT_LABEL,
  REVIEW_FALLBACK_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import ShortAddress from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ShortAddress'
import { BlockedBadge } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/BlockedBadge'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { cn } from '@safe-global/views/utils/cn'
import TokenIcon from '@/components/common/TokenIcon'
import ChangeBadge from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/ChangeBadge'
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
  isEdit?: boolean
}

const TokenLine = ({ token: { address, symbol, logoUri, change } }: Pick<AllowlistRuleDisplay, 'token'>) => {
  const isRemoved = change === 'removed'

  return (
    <span className="flex items-center gap-2" data-testid={`allowlist-review-token-${address}`}>
      <span className={cn('flex shrink-0', isRemoved && 'opacity-50')}>
        <TokenIcon logoUri={logoUri} tokenSymbol={symbol} size={24} />
      </span>
      <span className="flex min-w-0 flex-col items-start gap-1">
        <Typography
          variant="paragraph-small-medium"
          color={isRemoved ? 'muted' : 'default'}
          className={cn('leading-none', isRemoved && 'opacity-50')}
        >
          {symbol}
        </Typography>
        {!sameAddress(address, ZERO_ADDRESS) && (
          <span className={cn('flex', isRemoved && 'opacity-50')} data-testid="allowlist-review-token-address">
            <ShortAddress address={address} />
          </span>
        )}
      </span>
      {change && <ChangeBadge change={change} size="status" />}
    </span>
  )
}

const AllowlistPolicyDetails = ({
  safe,
  rules,
  fallback,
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
              <BlockedBadge data-testid="allowlist-fallback" />
            </SummaryLine>
          </SummaryRow>
        </div>
      </Card>
    )}
  </div>
)

export default AllowlistPolicyDetails
