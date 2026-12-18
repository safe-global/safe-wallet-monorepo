import type { ReactElement } from 'react'
import { OperationType } from '@safe-global/types-kit'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import PolicyConfigurationsReview from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/PolicyConfigurationsReview'
import type {
  ReviewRule,
  ReviewTokenTransfers,
} from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/types'
import {
  FALLBACK_TARGET_NAME,
  POLICY_LABELS,
  REJECT_RULE_DESCRIPTION,
  RULE_DELEGATE_CALL_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import TokenIcon from '@/components/common/TokenIcon'
import { generateDataRowValue, TxDataRow } from '@/components/transactions/TxDetails/Summary/TxDataRow'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { isFallbackAccess } from '@/features/policy-guard/public/services/fallbackAccess'
import { useChain } from '@/hooks/useChains'
import AccountIdentity from '../../components/AccountIdentity/AccountIdentity'
import type { AllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { toPolicyReview, type RuleReview, type TransferReview } from './policyReview'
import type { RuleKind } from './ruleKind'

type GetAddressInfo = (address: string) => AllowlistAddressInfo

export const RuleAddress = ({ address, info }: { address: string; info: AllowlistAddressInfo }): ReactElement | null =>
  generateDataRowValue(address, 'address', true, { value: address, name: info.name, logoUri: info.logoUri })

const targetInfo = (configuration: PolicyConfiguration, getAddressInfo: GetAddressInfo): AllowlistAddressInfo =>
  isFallbackAccess(configuration) ? { name: FALLBACK_TARGET_NAME } : getAddressInfo(configuration.target)

const RULE_DESCRIPTIONS: Partial<Record<RuleKind, string>> = {
  reject: REJECT_RULE_DESCRIPTION,
  removal: POLICY_LABELS.removal,
}

const ruleId = ({ target, selector, operation }: PolicyConfiguration): string => `${target}-${selector}-${operation}`

const CONFIGURATION_FIELDS = ['target', 'selector', 'operation', 'policy', 'data'] as const

const RuleContractData = ({ configuration }: { configuration: PolicyConfiguration }): ReactElement => (
  <div className="flex flex-col gap-1.5" data-testid="rule-configuration">
    {CONFIGURATION_FIELDS.map((field) => (
      <TxDataRow key={field} title={field}>
        {generateDataRowValue(String(configuration[field]), 'rawData')}
      </TxDataRow>
    ))}
  </div>
)

type PolicyRulesReviewProps = {
  chainId: string
  safeAddress: string
  configurations: PolicyConfiguration[]
  getAddressInfo: GetAddressInfo
}

/** The rules a guard call sets, grouped by what they mean for the Safe, each marked as added or removed. */
const PolicyRulesReview = ({
  chainId,
  safeAddress,
  configurations,
  getAddressInfo,
}: PolicyRulesReviewProps): ReactElement => {
  const nativeCurrency = useChain(chainId)?.nativeCurrency
  const review = toPolicyReview(chainId, safeAddress, configurations)

  const contractData = (configuration: PolicyConfiguration): ReactElement => (
    <RuleContractData key={ruleId(configuration)} configuration={configuration} />
  )

  const tokenInfo = (token: string): AllowlistAddressInfo => {
    const info = getAddressInfo(token)
    if (info.name || !sameAddress(token, ZERO_ADDRESS)) {
      return info
    }
    return { name: nativeCurrency?.symbol, logoUri: nativeCurrency?.logoUri }
  }

  const toTransfers = (transfer: TransferReview): ReviewTokenTransfers => {
    const { name, logoUri } = tokenInfo(transfer.token)
    const symbol = name ?? shortenAddress(transfer.token)

    return {
      id: transfer.token,
      address: name && !sameAddress(transfer.token, ZERO_ADDRESS) ? transfer.token : undefined,
      symbol,
      icon: <TokenIcon logoUri={logoUri ?? undefined} tokenSymbol={symbol} size={24} />,
      change: transfer.isRemoved ? 'removed' : undefined,
      recipients: transfer.recipients.map(({ address, change }) => ({
        address,
        change,
        identity: <AccountIdentity address={address} name={getAddressInfo(address).name ?? undefined} showCopyButton />,
      })),
      contractData: transfer.configurations.map(contractData),
    }
  }

  const toRule = ({ kind, change, configuration }: RuleReview): ReviewRule => {
    const target = targetInfo(configuration, getAddressInfo).name ?? shortenAddress(configuration.target)
    const where =
      configuration.operation === OperationType.DelegateCall ? `${target} · ${RULE_DELEGATE_CALL_LABEL}` : target

    return {
      id: ruleId(configuration),
      title: kind === 'removal' ? target : POLICY_LABELS[kind],
      description: RULE_DESCRIPTIONS[kind] ?? where,
      change,
      contractData: contractData(configuration),
    }
  }

  return (
    <PolicyConfigurationsReview
      transfers={review.transfers.map(toTransfers)}
      signerActions={review.signerActions.map(toRule)}
      everythingElse={review.everythingElse.map(toRule)}
      otherRules={review.otherRules.map(toRule)}
      housekeeping={review.housekeeping.map(toRule)}
    />
  )
}

export default PolicyRulesReview
