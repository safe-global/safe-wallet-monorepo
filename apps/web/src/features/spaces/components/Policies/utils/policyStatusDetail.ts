import { formatSignedCount } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/format'
import {
  blockedStatusDetail,
  partiallyBlockedStatusDetail,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/messages'
import { formatAppliesAt } from '@safe-global/views/features/spaces/components/Policies/utils/policyStatusDetail'
import { isActiveAllowlistPolicy, type Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { joinNames } from '../SpendingLimitFlow/Summary/describePolicy'

/**
 * Tells the pending states apart (signatures still missing, ready to execute, or waiting out the delay) and names what
 * the recipient allowlist blocks of a spending limit.
 */
export const getPolicyStatusDetail = (policy: Policy, nowMs = Date.now()): string | undefined => {
  if (isActiveAllowlistPolicy(policy) && policy.scheduledChange) {
    const { closedAs, appliesAt } = policy.scheduledChange
    return closedAs ? undefined : formatAppliesAt(appliesAt, nowMs)
  }
  if (policy.type === 'spending-limit' && policy.status === 'active' && policy.allowlistBlock) {
    const { tokens, blocksAll } = policy.allowlistBlock
    const names = joinNames(tokens.map(({ symbol }) => symbol))
    return blocksAll ? blockedStatusDetail(names) : partiallyBlockedStatusDetail(names)
  }
  if (policy.status === 'failed') return 'The transaction failed. Nothing changed on this account.'
  if (policy.status !== 'pending') return undefined

  const { confirmationsSubmitted, confirmationsRequired } = policy

  return confirmationsSubmitted >= confirmationsRequired
    ? 'Ready to execute'
    : formatSignedCount(confirmationsSubmitted, confirmationsRequired)
}
