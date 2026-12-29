import { useMemo } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import type { TransactionData } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { mapConfigurationGroups } from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/configurationGroups'
import type { QueueTxRow } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import type {
  PolicyConfigurationItem,
  PolicyConfigurations,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  getCallConfigurations,
  getRequestedRoot,
  getRequestedRoots,
  hasPolicyGuardCall,
  isPolicyGuardCall,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { toMetaTransactionData, toTransactionCalls } from '@/features/policy-guard/public/services/transactionCalls'
import { useChain, useHasFeature } from '@/hooks/useChains'
import { useStoredConfigurationRequest } from '../../../Policies/hooks/useStoredConfigurationRequest'
import { useAllowlistAddressInfo } from '../../../Policies/RecipientAllowlistFlow/hooks/useAllowlistAddressInfo'
import {
  CONFIGURATION_FIELDS,
  toPolicyReviewDisplay,
  type ConfigurationDisplay,
} from '../../../Policies/RecipientAllowlistFlow/ReviewStep/policyReview'

export type GetPolicyConfigurations = (
  call: Pick<MetaTransactionData, 'to' | 'data' | 'operation'>,
) => PolicyConfigurations | undefined

const toContractData = (configurations: PolicyConfiguration[]): QueueTxRow[] =>
  // A token's configurations can share a target and selector, so a row is keyed by the configuration's place
  configurations.flatMap((configuration, index) =>
    CONFIGURATION_FIELDS.map((field) => ({
      id: `${index}-${field}`,
      label: field,
      value: { kind: 'mono' as const, text: String(configuration[field]) },
    })),
  )

const toConfigurationItem = ({ configuration, ...display }: ConfigurationDisplay): PolicyConfigurationItem => ({
  ...display,
  contractData: toContractData([configuration]),
})

/**
 * The configurations of a call of the drawer's transaction that configures a known policy guard. A request carries only its
 * root, so its configurations come from CGW, fetched for the transaction's first requested root. Nothing while the chain has
 * the allowlist off.
 */
export const usePolicyConfigurations = (
  chainId: string,
  safeAddress: string,
  txData?: TransactionData | null,
): GetPolicyConfigurations => {
  const isEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const calls = useMemo(
    () => (isEnabled && txData ? toTransactionCalls(chainId, toMetaTransactionData(txData)) : []),
    [isEnabled, chainId, txData],
  )
  const getAddressInfo = useAllowlistAddressInfo(undefined, { skip: !hasPolicyGuardCall(chainId, calls) })
  const nativeCurrency = useChain(chainId)?.nativeCurrency
  const stored = useStoredConfigurationRequest({ chainId, safeAddress }, getRequestedRoots(chainId, calls)[0])

  return (call) => {
    if (!isEnabled || !isPolicyGuardCall(chainId, call)) {
      return undefined
    }
    const configurations = getCallConfigurations(call, stored.configurations)
    if (!configurations) {
      // invalidateRoot sets no configurations, and calldata that doesn't decode keeps the call's own rows
      if (!getRequestedRoot(call)) {
        return undefined
      }
      return stored.isLoading ? { state: 'loading' } : { state: 'unavailable' }
    }
    const review = toPolicyReviewDisplay(chainId, safeAddress, configurations, getAddressInfo, nativeCurrency)
    return {
      state: 'ready',
      transfers: review.transfers.map(({ configurations, ...token }) => ({
        ...token,
        contractData: toContractData(configurations),
      })),
      ...mapConfigurationGroups(review, toConfigurationItem),
    }
  }
}
