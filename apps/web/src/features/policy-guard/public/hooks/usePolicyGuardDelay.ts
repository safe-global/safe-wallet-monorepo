import { POLICY_GUARD_DELAY_SECONDS } from '@safe-global/utils/features/policy-guard/constants'
import { getPolicyGuardAddress, getPolicyGuardDelay } from '../services/policyEngineDeployments'
import { usePolicyGuardDelayRead } from './usePolicyGuardDelayRead'

/** The deployment's known delay stands in until the chain read settles */
export const usePolicyGuardDelay = (chainId: string, guardAddress?: string): number => {
  const address = guardAddress || getPolicyGuardAddress(chainId)
  const { delaySeconds } = usePolicyGuardDelayRead(chainId, address)

  return delaySeconds ?? getPolicyGuardDelay(chainId, address) ?? POLICY_GUARD_DELAY_SECONDS
}
