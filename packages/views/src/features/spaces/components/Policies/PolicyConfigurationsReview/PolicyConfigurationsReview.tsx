import type { ReactElement } from 'react'
import { ChevronDown } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@safe-global/views/components/ui/collapsible'
import PolicyGroup from './PolicyGroup'
import PolicyConfigurationRow from './PolicyConfigurationRow'
import TokenTransfersCard from './TokenTransfersCard'
import type { ReviewConfiguration, ReviewTokenTransfers } from './types'

export type PolicyConfigurationsReviewProps = {
  transfers: ReviewTokenTransfers[]
  signerActions: ReviewConfiguration[]
  otherConfigurations: ReviewConfiguration[]
  removedConfigurations: ReviewConfiguration[]
}

const ConfigurationGroupList = ({
  title,
  configurations,
}: {
  title: string
  configurations: ReviewConfiguration[]
}): ReactElement | null =>
  configurations.length > 0 ? (
    <PolicyGroup title={title}>
      {configurations.map(({ id, ...configuration }) => (
        <PolicyConfigurationRow key={id} {...configuration} />
      ))}
    </PolicyGroup>
  ) : null

/** The configurations of a policy change, grouped by what they are about instead of listed in call order. */
const PolicyConfigurationsReview = ({
  transfers,
  signerActions,
  otherConfigurations,
  removedConfigurations,
}: PolicyConfigurationsReviewProps): ReactElement => (
  <div className="flex flex-col gap-6" data-testid="policy-configurations-review">
    {transfers.length > 0 && (
      <PolicyGroup title="Transfers">
        {transfers.map(({ id, ...token }) => (
          <TokenTransfersCard key={id} {...token} />
        ))}
      </PolicyGroup>
    )}

    <ConfigurationGroupList title="Signer actions" configurations={signerActions} />
    <ConfigurationGroupList title="Other rules" configurations={otherConfigurations} />

    {removedConfigurations.length > 0 && (
      <Collapsible>
        <CollapsibleTrigger
          className="group flex items-center gap-1 text-sm font-medium text-muted-foreground"
          data-testid="policy-removed-configurations"
        >
          Removed rules ({removedConfigurations.length})
          <ChevronDown className="size-4 group-data-[panel-open]:rotate-180" aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="flex flex-col gap-2 pt-2">
            {removedConfigurations.map(({ id, ...configuration }) => (
              <PolicyConfigurationRow key={id} {...configuration} />
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    )}
  </div>
)

export default PolicyConfigurationsReview
