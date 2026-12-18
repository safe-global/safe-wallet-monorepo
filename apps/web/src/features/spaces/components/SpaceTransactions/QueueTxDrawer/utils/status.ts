import type { QueueTxStatus } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import type { QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import { getGaugeTone, getStatusHint, getStatusTitle } from '../../SignersTooltip/utils'

/**
 * The Summary's status chip, with the same words as the gauge's tooltip. A transaction behind an earlier nonce that the
 * user can't act on has none: the Nonce row says what it waits on. One they can sign anyway says so.
 */
export const getSummaryStatus = (args: {
  status: QueueStatus
  nonce?: number
  nextNonce?: number
  missing: number
  waitingOn?: string[]
}): QueueTxStatus | undefined => {
  const { status, nonce, nextNonce } = args
  const behind = nonce !== undefined && nextNonce !== undefined && nonce > nextNonce
  if (status === 'blocked' || (status === 'waiting' && behind)) {
    return undefined
  }
  const hint = getStatusHint(args)
  const label = status === 'sign' && behind ? 'Sign ahead' : getStatusTitle(status, nextNonce)
  return { label, tone: getGaugeTone(status), hint }
}
