import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { PendingGuardInstallationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  isActiveAllowlistPolicy,
  isSamePolicySafe,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { toQueuedTransactionFields } from './queuedTransactionFields'

const clearsSlot = (dto: PendingGuardInstallationDto, kind: PendingGuardInstallationDto['changes'][number]['kind']) =>
  dto.changes.some((change) => change.kind === kind && (change.to === null || sameAddress(change.to, ZERO_ADDRESS)))

/** Whether the queued transaction takes the guard off both slots, as the last step of a removal does. */
const isGuardRemoval = (dto: PendingGuardInstallationDto): boolean =>
  clearsSlot(dto, 'set-guard') && clearsSlot(dto, 'set-module-guard')

/**
 * A queued guard removal shows on the row of the applied removal, which keeps its id. Other guard changes do not, nor
 * does a guard removal queued in any other state.
 */
export const mergeGuardRemovals = (dtos: readonly PendingGuardInstallationDto[], policies: Policy[]): Policy[] =>
  policies.map((policy) => {
    if (!isActiveAllowlistPolicy(policy) || !policy.awaitingGuardRemoval) {
      return policy
    }

    const dto = dtos.find((candidate) => isGuardRemoval(candidate) && isSamePolicySafe(candidate.safe, policy.safe))
    if (!dto) {
      return policy
    }

    return {
      id: policy.id,
      type: 'allowlist',
      safe: policy.safe,
      enforcement: policy.enforcement,
      enabled: policy.enabled,
      ...(policy.missingGuardSlot && { missingGuardSlot: policy.missingGuardSlot }),
      data: policy.data,
      status: 'pending',
      operation: 'remove',
      step: 'remove-guard',
      ...toQueuedTransactionFields(dto.transaction),
    }
  })
