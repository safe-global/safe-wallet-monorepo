import type { ReactElement } from 'react'
import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import Track from '@/components/common/Track'
import ExecuteTxButton from '@/components/transactions/ExecuteTxButton'
import SignTxButton from '@/components/transactions/SignTxButton'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import type { PendingTx } from '@/store/pendingTxsSlice'
import type { QueueTxEntry } from '../types'
import type { DrawerAction } from '../utils/actions'
import { NonceTakenAction, PendingRowAction } from '../../PendingRowAction'
import { QUEUE_DRAWER_ENTRY_POINT } from '../../utils'

type DrawerPrimaryActionProps = {
  entry: QueueTxEntry
  action: DrawerAction
  pendingTx?: PendingTx
  /** Opens the transaction this one waits on */
  onGoTo?: () => void
}

const TrackInitiated = ({ action, children }: { action: 'execute' | 'confirm'; children: ReactElement }) => {
  const spaceId = useUrlSpaceId()
  return (
    <Track
      {...SPACE_EVENTS.TRANSACTION_INITIATED}
      mixpanelParams={{ workspace_id: spaceId, action, entry_point: QUEUE_DRAWER_ENTRY_POINT }}
    >
      {children}
    </Track>
  )
}

/** The queue row's own action buttons, so the drawer allows exactly what the row allows */
const DrawerPrimaryAction = ({ entry, action, pendingTx, onGoTo }: DrawerPrimaryActionProps): ReactElement | null => {
  const tx = entry.item.transaction
  switch (action.kind) {
    case 'pending':
      return pendingTx ? <PendingRowAction txId={tx.id} pendingTx={pendingTx} /> : null
    case 'nonceTaken':
      return <NonceTakenAction tx={tx} nonce={action.nonce} />
    case 'goTo':
      return onGoTo ? (
        <Tooltip>
          <TooltipTrigger render={<Button variant="outline" onClick={onGoTo} />}>Go to #{action.nonce}</TooltipTrigger>
          <TooltipContent>{action.hint}</TooltipContent>
        </Tooltip>
      ) : null
    case 'execute':
      return (
        <TrackInitiated action="execute">
          <ExecuteTxButton txSummary={tx} />
        </TrackInitiated>
      )
    case 'sign':
      return (
        <TrackInitiated action="confirm">
          <SignTxButton txSummary={tx} label="Sign" hint={action.hint} />
        </TrackInitiated>
      )
    default: {
      const noAction: 'expired' | 'blocked' = action.kind
      void noAction
      return null
    }
  }
}

export default DrawerPrimaryAction
