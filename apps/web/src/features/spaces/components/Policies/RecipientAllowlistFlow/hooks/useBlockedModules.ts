import { useMemo } from 'react'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { useIsEditMode } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { useRecoveryModules } from '@/features/recovery/public/hooks/useRecoveryModules'
import { getDeployedSpendingLimitModuleAddress } from '@/features/spending-limits/public/services/spendingLimitDeployments'
import { getBlockedSpendingLimitTokens, type BlockedModules } from '../utils/blockedModules'

export type BlockedModulesResult = {
  /** Undefined until the modules are read */
  blockedModules?: BlockedModules
  isError: boolean
  refetch: () => void
}

const NO_MODULES: AddressInfo[] = []

/** What the setup of an allowlist blocks on the Safe of the flow. An edit blocks nothing new, so it has nothing to tell. */
export const useBlockedModules = (
  spendingLimitTokens: PolicyTokenInfo[],
  allowedTokens: string[],
): BlockedModulesResult => {
  const isEditMode = useIsEditMode()
  const scope = useSafeScope()
  const chainId = scope?.chainId
  const safeModules = scope?.safe?.modules

  const modules = useMemo(
    () =>
      isEditMode || !chainId || !safeModules
        ? NO_MODULES
        : safeModules.filter((module) => !getDeployedSpendingLimitModuleAddress(chainId, [module])),
    [isEditMode, chainId, safeModules],
  )
  const { recoveryModules, error, refetch } = useRecoveryModules(modules)

  const blockedModules = useMemo(() => {
    if (!recoveryModules) {
      return
    }
    const otherModules = modules.filter(({ value }) => !recoveryModules.some((address) => sameAddress(address, value)))
    return {
      hasRecovery: otherModules.length < modules.length,
      spendingLimitTokens: isEditMode ? [] : getBlockedSpendingLimitTokens(spendingLimitTokens, allowedTokens),
      otherModules,
    }
  }, [recoveryModules, modules, isEditMode, spendingLimitTokens, allowedTokens])

  return { blockedModules, isError: !!error, refetch }
}
