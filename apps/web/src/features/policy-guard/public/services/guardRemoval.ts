import { OperationType } from '@safe-global/types-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { MULTISEND_SIGNATURE_HASH } from '@safe-global/utils/components/tx/ApprovalEditor/utils/approvals'
import type { PolicyConfiguration } from '../types'
import { getOfficialMultiSendCallOnlyAddresses } from '../../services/firstSetupDefaults'
import { clearGuardExitConfigurations } from './allowlistConfigurations'
import { FALLBACK_SELECTOR } from './fallbackAccess'
import { REJECT_SELECTOR } from './rejectAccess'

const unbind = (target: string, selector: string, operation: OperationType): PolicyConfiguration => ({
  target,
  selector,
  operation,
  policy: ZERO_ADDRESS,
  data: '0x',
})

/**
 * The second root of a removal: unbinds the Safe setters that the first root allows, and the MultiSend, reject and
 * fallback rules of the first setup, so the guard holds no rule for the Safe once both are applied.
 */
export const buildGuardRemovalCleanupConfigurations = (chainId: string, safeAddress: string): PolicyConfiguration[] => [
  ...clearGuardExitConfigurations(safeAddress),
  unbind(safeAddress, REJECT_SELECTOR, OperationType.Call),
  ...getOfficialMultiSendCallOnlyAddresses(chainId).map((target) =>
    unbind(target, MULTISEND_SIGNATURE_HASH, OperationType.DelegateCall),
  ),
  ...[OperationType.Call, OperationType.DelegateCall].map((operation) =>
    unbind(ZERO_ADDRESS, FALLBACK_SELECTOR, operation),
  ),
]
