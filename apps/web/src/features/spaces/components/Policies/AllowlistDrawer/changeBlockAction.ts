import type {
  ChangeBlockAction,
  ChangeBlockTarget,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/ChangeBlockNote'
import {
  RETRY_LABEL,
  VIEW_TRANSACTION_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { isQueuedBlock, type AllowlistChangeBlock } from './resolveState'

/** Only the Safe's queue offers to execute, reject and delete every transaction that can be in the way. */
export const toChangeBlockAction = (
  block: AllowlistChangeBlock | undefined,
  queue: ChangeBlockTarget | undefined,
): ChangeBlockAction | undefined => {
  if (isQueuedBlock(block)) {
    return queue && { label: VIEW_TRANSACTION_LABEL, ...queue }
  }

  return block?.reason === 'failed' && block.retry ? { label: RETRY_LABEL, onClick: block.retry } : undefined
}
