import { useMemo } from 'react'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { useRecoveryModules } from '@/features/recovery/public/hooks/useRecoveryModules'
import { getDeployedSpendingLimitModuleAddress } from '@/features/spending-limits/public/services/spendingLimitDeployments'
import { getBlockedSpendingLimitTokens, type AllowlistTokens, type BlockedModules } from '../utils/blockedModules'

export type BlockedModulesResult = {
  /** Undefined until the modules are read */
  blockedModules?: BlockedModules
  isError: boolean
  refetch: () => void
}

const NO_MODULES: AddressInfo[] = []

/** What a setup or an edit of the allowlist blocks on the Safe of the flow. An edit can only block spending limits. */
export const useBlockedModules = ({
  spendingLimitTokens,
  allowedTokens,
  previousTokens,
}: AllowlistTokens): BlockedModulesResult => {
  const isEdit = previousTokens !== undefined
  const scope = useSafeScope()
  const chainId = scope?.chainId
  const safe = scope?.safe
  const isReady = isEdit || safe !== undefined

  const modules = useMemo(
    () =>
      isEdit || !chainId || !safe?.modules
        ? NO_MODULES
        : safe.modules.filter((module) => !getDeployedSpendingLimitModuleAddress(chainId, [module])),
    [isEdit, chainId, safe?.modules],
  )
  const { recoveryModules, error, refetch } = useRecoveryModules(modules)

  const blockedModules = useMemo(() => {
    if (!isReady || !recoveryModules) {
      return
    }
    const otherModules = modules.filter(({ value }) => !recoveryModules.some((address) => sameAddress(address, value)))
    return {
      hasRecovery: otherModules.length < modules.length,
      spendingLimitTokens: getBlockedSpendingLimitTokens({ spendingLimitTokens, allowedTokens, previousTokens }),
      otherModules,
    }
  }, [isReady, recoveryModules, modules, spendingLimitTokens, allowedTokens, previousTokens])

  return { blockedModules, isError: !!error, refetch }
}
