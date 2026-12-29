import type { ReactElement } from 'react'
import PolicyGroup from './PolicyGroup'
import PolicyConfigurationRow from './PolicyConfigurationRow'
import TokenTransfersCard from './TokenTransfersCard'
import type { ReviewConfiguration, ReviewTokenTransfers } from './types'

export type PolicyConfigurationsReviewProps = {
  transfers: ReviewTokenTransfers[]
  signerActions: ReviewConfiguration[]
  otherConfigurations: ReviewConfiguration[]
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
  </div>
)

export default PolicyConfigurationsReview
