import type { QueueListItem } from '../../SpaceQueueTable/queueList'
import type { QueueTxEntry } from '../types'

export const isTxEntry = (item: QueueListItem): item is QueueTxEntry => item.kind === 'transaction'

/** Where the open transaction sits among the rows the table shows, and its neighbours */
export const getNavigation = (
  ids: string[],
  activeId: string | undefined,
): { index: number; count: number; previousId?: string; nextId?: string } => {
  const index = activeId ? ids.indexOf(activeId) : -1
  return {
    index,
    count: ids.length,
    previousId: index > 0 ? ids[index - 1] : undefined,
    nextId: index >= 0 && index < ids.length - 1 ? ids[index + 1] : undefined,
  }
}
