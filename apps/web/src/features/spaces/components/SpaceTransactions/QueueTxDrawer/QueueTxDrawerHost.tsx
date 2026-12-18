import { useState, type ReactElement } from 'react'
import { useQueueDrawerHost } from '../SpaceQueueTable/queueNavigation'
import { useQueueTxDrawerUrl } from './hooks/useQueueTxDrawerUrl'
// Static: the page already loads lazily through public/components/SpaceTransactionsPage
import SpaceQueueTxDrawer from '.'

/** Opens the drawer from the `tx` param. Outside the table, so the drawer stays when the table unmounts. */
const QueueTxDrawerHost = ({ spaceId }: { spaceId: string }): ReactElement | null => {
  const { txId, openTx, closeTx } = useQueueTxDrawerUrl()
  useQueueDrawerHost(txId, openTx)

  // Mounted from the first opening on, so it can slide out when closed
  const [opened, setOpened] = useState(!!txId)
  if (txId && !opened) {
    setOpened(true)
  }
  if (!opened) {
    return null
  }

  return <SpaceQueueTxDrawer spaceId={spaceId} txId={txId} openTx={openTx} closeTx={closeTx} />
}

export default QueueTxDrawerHost
