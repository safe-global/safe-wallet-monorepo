import { useEffect, useState, type ReactElement } from 'react'
import type { QueueDrawerBridge } from '../SpaceQueueTable/queueNavigation'
import { useQueueTxDrawerUrl } from './hooks/useQueueTxDrawerUrl'
// Static: the page already loads lazily through public/components/SpaceTransactionsPage
import SpaceQueueTxDrawer from '.'

/** Opens the drawer from the `tx` param. Outside the table, so the drawer stays when the table unmounts. */
const QueueTxDrawerHost = ({
  spaceId,
  bridge,
}: {
  spaceId: string
  bridge: QueueDrawerBridge
}): ReactElement | null => {
  const { txId, openTx, closeTx } = useQueueTxDrawerUrl()
  useEffect(() => bridge.setOpener(openTx), [bridge, openTx])
  useEffect(() => {
    bridge.active.set(txId)
    if (!txId) bridge.cancelReveal()
  }, [bridge, txId])

  // Mounted from the first opening on, so it can slide out when closed
  const [opened, setOpened] = useState(!!txId)
  if (txId && !opened) setOpened(true)
  if (!opened) return null

  return <SpaceQueueTxDrawer spaceId={spaceId} txId={txId} openTx={openTx} closeTx={closeTx} bridge={bridge} />
}

export default QueueTxDrawerHost
