import { useMemo } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { getRequestedRoots } from '@/features/policy-guard/public/services/policyGuardEncoders'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import useChainId from '@/hooks/useChainId'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useStoredConfigurationRequest } from './useStoredConfigurationRequest'

type RequestedConfigurations = {
  configurations?: PolicyConfiguration[]
  isLoading: boolean
  /** The calls request a root, and the app has no configurations to show for it. */
  isUnavailable: boolean
}

/** What CGW stores for the root that the calls request from a known guard of the current Safe. */
export const useRequestedConfigurations = (calls: MetaTransactionData[]): RequestedConfigurations => {
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const roots = useMemo(() => getRequestedRoots(chainId, calls), [chainId, calls])
  // The app requests one root per transaction, so no stored set can match a transaction that requests several
  const root = roots.length === 1 ? roots[0] : undefined
  const { configurations, isLoading } = useStoredConfigurationRequest({ chainId, safeAddress }, root)

  return { configurations, isLoading, isUnavailable: roots.length > 0 && !isLoading && !configurations }
}
