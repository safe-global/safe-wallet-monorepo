import { getSafeToL2MigrationDeployment } from '@safe-global/safe-deployments'
import { sameAddress } from '@safe-global/utils/utils/addresses'

/** The Safe level trusts a delegate call inside a batch only to the L2 migration contract */
export const isTrustedDelegateTarget = (to: string, chainId: string): boolean =>
  sameAddress(to, getSafeToL2MigrationDeployment()?.networkAddresses[chainId])
