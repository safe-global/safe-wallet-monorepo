import type { ReactElement } from 'react'
import { ChevronDown } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@safe-global/views/components/ui/collapsible'
import PolicyGroup from './PolicyGroup'
import PolicyRuleRow from './PolicyRuleRow'
import TokenTransfersCard from './TokenTransfersCard'
import type { ReviewRule, ReviewTokenTransfers } from './types'

export type PolicyConfigurationsReviewProps = {
  transfers: ReviewTokenTransfers[]
  signerActions: ReviewRule[]
  everythingElse: ReviewRule[]
  otherRules: ReviewRule[]
  housekeeping: ReviewRule[]
}

const RuleGroup = ({ title, rules }: { title: string; rules: ReviewRule[] }): ReactElement | null =>
  rules.length > 0 ? (
    <PolicyGroup title={title}>
      {rules.map(({ id, ...rule }) => (
        <PolicyRuleRow key={id} {...rule} />
      ))}
    </PolicyGroup>
  ) : null

/** The configurations of a policy change, grouped by what they mean for the Safe instead of listed in call order. */
const PolicyConfigurationsReview = ({
  transfers,
  signerActions,
  everythingElse,
  otherRules,
  housekeeping,
}: PolicyConfigurationsReviewProps): ReactElement => (
  <div className="flex flex-col gap-6" data-testid="policy-configurations-review">
    {transfers.length > 0 && (
      <PolicyGroup title="Allowed transfers">
        {transfers.map(({ address, ...token }) => (
          <TokenTransfersCard key={address} {...token} />
        ))}
      </PolicyGroup>
    )}

    <RuleGroup title="Still possible for signers" rules={signerActions} />
    <RuleGroup title="Everything else" rules={everythingElse} />
    <RuleGroup title="Other rules" rules={otherRules} />

    {housekeeping.length > 0 && (
      <Collapsible>
        <CollapsibleTrigger
          className="group flex items-center gap-1 text-sm font-medium text-muted-foreground"
          data-testid="policy-housekeeping"
        >
          Housekeeping ({housekeeping.length})
          <ChevronDown className="size-4 group-data-[panel-open]:rotate-180" aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="flex flex-col gap-2 pt-2">
            {housekeeping.map(({ id, ...rule }) => (
              <PolicyRuleRow key={id} {...rule} />
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    )}
  </div>
)

export default PolicyConfigurationsReview
