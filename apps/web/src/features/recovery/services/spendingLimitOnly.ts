import { type SafeState } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
// NOTE: Import directly from deployments file (not barrel) to avoid circular dependency
import { getDeployedSpendingLimitModuleAddress } from '@/features/spending-limits/public/services/spendingLimitDeployments'

export function isOnlySpendingLimitEnabled(chainId: string, modules: SafeState['modules']) {
  if (modules && modules.length > 1) {
    return false
  }
  const spendingLimit = getDeployedSpendingLimitModuleAddress(chainId, modules)
  return !!spendingLimit
}
