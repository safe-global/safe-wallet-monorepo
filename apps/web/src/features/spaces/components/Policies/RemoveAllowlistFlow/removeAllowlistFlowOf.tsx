import type { ReactElement } from 'react'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import { toAllowlistRules } from '../RecipientAllowlistFlow/utils/allowlistEdit'
import RemoveAllowlistFlow from './index'

/** The flow that removes the rules in force; undefined when no guard enforces them. */
export const removeAllowlistFlowOf = (policy: ActiveAllowlistPolicy): ReactElement | undefined => {
  const { enforcement, safe } = policy
  if (enforcement.via !== 'guard') return undefined
  return (
    <RemoveAllowlistFlow
      chainId={safe.chainId}
      safeAddress={safe.address}
      guardAddress={enforcement.guardAddress}
      rules={toAllowlistRules(policy.data.entries)}
    />
  )
}
