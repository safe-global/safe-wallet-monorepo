import type {
  ChangeBlockAction,
  ChangeBlockTarget,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/ChangeBlockNote'
import {
  RETRY_LABEL,
  VIEW_TRANSACTION_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { isQueuedBlock, type AllowlistChangeBlock } from './resolveState'

export const toChangeBlockAction = (
  block: AllowlistChangeBlock | undefined,
  toTransaction: (safeTxHash: string) => ChangeBlockTarget | undefined,
): ChangeBlockAction | undefined => {
  if (isQueuedBlock(block)) {
    const transaction = toTransaction(block.safeTxHash)
    return transaction && { label: VIEW_TRANSACTION_LABEL, ...transaction }
  }

  return block?.reason === 'failed' && block.retry ? { label: RETRY_LABEL, onClick: block.retry } : undefined
}
