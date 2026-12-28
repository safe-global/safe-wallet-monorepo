import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { ForeignGuard, GuardSlot, PolicyGuardState } from '../public/types'
import { isPolicyGuardOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import { getMissingGuardSlot } from '../public/services/missingGuardSlot'

export const resolvePolicyGuardState = ({
  txGuard,
  moduleGuard,
  chainId,
}: {
  txGuard: string
  moduleGuard: string
  chainId: string
}): PolicyGuardState => {
  const slots: Array<{ slot: GuardSlot; address: string }> = [
    { slot: 'transaction', address: txGuard },
    { slot: 'module', address: moduleGuard },
  ]
  const isEmpty = (address: string) => sameAddress(address, ZERO_ADDRESS)

  const foreignGuards: ForeignGuard[] = slots.filter(
    ({ address }) => !isEmpty(address) && !isPolicyGuardOnChain(chainId, address),
  )
  if (foreignGuards.length) {
    return { status: 'unknown', foreignGuards }
  }

  const policyGuards = {
    transaction: isEmpty(txGuard) ? undefined : txGuard,
    module: isEmpty(moduleGuard) ? undefined : moduleGuard,
  }
  const guardAddress = policyGuards.transaction ?? policyGuards.module
  if (!guardAddress) {
    return { status: 'none' }
  }

  const missingSlot = getMissingGuardSlot(policyGuards)
  return missingSlot ? { status: 'partial', missingSlot, guardAddress } : { status: 'known', guardAddress }
}
