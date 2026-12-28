import { useEffect, type ReactElement } from 'react'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'
import { useAllowlistChangeBlock } from '../../hooks/useAllowlistChangeBlock'
import ChangeBlockAlert from './ChangeBlockAlert'

export type ExistingAllowlistProps = {
  allowlist: ActiveAllowlistPolicy
  policies: readonly Policy[]
  onEditAllowlist?: (policy: ActiveAllowlistPolicy) => void
}

/** Turns the setup into the edit of the allowlist the Safe already has, or says why it can't be edited now. */
const ExistingAllowlist = ({ allowlist, policies, onEditAllowlist }: ExistingAllowlistProps): ReactElement | null => {
  const block = useAllowlistChangeBlock(policies, allowlist)

  useEffect(() => {
    if (!block) {
      onEditAllowlist?.(allowlist)
    }
  }, [block, allowlist, onEditAllowlist])

  return block ? <ChangeBlockAlert block={block} safe={allowlist.safe} /> : null
}

export default ExistingAllowlist
