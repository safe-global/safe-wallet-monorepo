import type { ReactElement } from 'react'
import PolicyConfigurationsReview from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/PolicyConfigurationsReview'
import type { ReviewConfiguration } from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/types'
import { mapConfigurationGroups } from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/configurationGroups'
import EthHashInfo from '@/components/common/EthHashInfo'
import TokenIcon from '@/components/common/TokenIcon'
import NamedAddressInfo from '@/components/common/NamedAddressInfo'
import { generateDataRowValue, TxDataRow } from '@/components/transactions/TxDetails/Summary/TxDataRow'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { useChain } from '@/hooks/useChains'
import { Typography } from '@safe-global/views/components/ui/typography'
import type { AllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { CONFIGURATION_FIELDS, configurationId, toPolicyReviewDisplay, type ConfigurationDisplay } from './policyReview'

type GetAddressInfo = (address: string) => AllowlistAddressInfo

export const AddressRowValue = ({ address, info }: { address: string; info: AllowlistAddressInfo }): ReactElement => (
  <Typography variant="paragraph-small" as="div">
    <NamedAddressInfo
      address={address}
      name={info.name}
      customAvatar={info.logoUri}
      avatarSize={20}
      showPrefix={false}
      shortAddress={false}
      wrapAddress
      hasExplorer
      highlight4bytes
    />
  </Typography>
)

const TokenAddress = ({ address }: { address: string }): ReactElement => (
  <Typography variant="paragraph-small" as="div">
    <EthHashInfo
      address={address}
      showAvatar={false}
      showPrefix={false}
      showName={false}
      shortAddress={false}
      wrapAddress
      showCopyButton
      hasExplorer
      highlight4bytes
    />
  </Typography>
)

const ConfigurationContractData = ({ configuration }: { configuration: PolicyConfiguration }): ReactElement => (
  <div className="flex flex-col gap-1.5" data-testid="rule-configuration">
    {CONFIGURATION_FIELDS.map((field) => (
      <TxDataRow key={field} title={field}>
        {generateDataRowValue(String(configuration[field]), 'rawData')}
      </TxDataRow>
    ))}
  </div>
)

const toReviewConfiguration = ({ configuration, ...display }: ConfigurationDisplay): ReviewConfiguration => ({
  ...display,
  contractData: <ConfigurationContractData configuration={configuration} />,
})

type PolicyConfigurationChangesProps = {
  chainId: string
  safeAddress: string
  configurations: PolicyConfiguration[]
  getAddressInfo: GetAddressInfo
}

/** The configurations a guard call sets, grouped by what they mean for the Safe, each marked as added or removed. */
const PolicyConfigurationChanges = ({
  chainId,
  safeAddress,
  configurations,
  getAddressInfo,
}: PolicyConfigurationChangesProps): ReactElement => {
  const nativeCurrency = useChain(chainId)?.nativeCurrency
  const review = toPolicyReviewDisplay(chainId, safeAddress, configurations, getAddressInfo, nativeCurrency)

  return (
    <PolicyConfigurationsReview
      transfers={review.transfers.map(({ logoUri, recipients, configurations, ...token }) => ({
        ...token,
        icon: <TokenIcon logoUri={logoUri} tokenSymbol={token.symbol} size={24} />,
        // In full, as the signer must be able to spot a lookalike address before signing
        addressValue: token.address && <TokenAddress address={token.address} />,
        recipients: recipients.map(({ address, name, change }) => ({
          address,
          change,
          identity: <AddressRowValue address={address} info={{ ...getAddressInfo(address), name }} />,
        })),
        contractData: configurations.map((configuration, index) => (
          <ConfigurationContractData key={`${configurationId(configuration)}-${index}`} configuration={configuration} />
        )),
      }))}
      {...mapConfigurationGroups(review, toReviewConfiguration)}
    />
  )
}

export default PolicyConfigurationChanges
