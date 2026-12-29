import { type PropsWithChildren, useContext, useEffect, useMemo, useRef } from 'react'
import { useTrustedTokenBalances } from '@/hooks/loadables/useTrustedTokenBalances'
import { createMultiTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import type { MultiTokenTransferParams } from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { Fragment } from 'react'
import { Separator } from '@safe-global/views/components/ui/separator'
import ReviewRecipientRow from './ReviewRecipientRow'
import ReviewTransaction from '@/components/tx/ReviewTransactionV2'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'

const ReviewTokenTransfer = ({
  params,
  onSubmit,
  txNonce,
  children,
}: PropsWithChildren<{
  params?: MultiTokenTransferParams
  onSubmit: () => void
  txNonce?: number
}>) => {
  const { setSafeTx, setSafeTxError, setNonce } = useContext(SafeTxContext)
  const [balances] = useTrustedTokenBalances()
  const scope = useSafeScope()
  const safeSDK = useSafeSDK()

  const recipients = useMemo(() => params?.recipients || [], [params?.recipients])
  // A build counts while the transfer on screen is still the one it built, so a balance refresh doesn't discard it
  const shownTransfer = useRef<string | undefined>(undefined)

  useEffect(() => () => (shownTransfer.current = undefined), [])

  useEffect(() => {
    if (txNonce !== undefined) {
      setNonce(txNonce)
    }

    if (!balances) {
      return
    }
    if (scope ? !scope.sdk : !safeSDK) {
      return
    }

    const transfers = createMultiTokenTransferParams(recipients, balances.items)
    const transfer = JSON.stringify({ scope: scope?.scopeKey, transfers })
    shownTransfer.current = transfer
    createMultiSendCallOnlyTx(transfers, scope)
      .then((tx) => {
        if (shownTransfer.current === transfer) {
          setSafeTx(tx)
        }
      })
      .catch((error) => {
        if (shownTransfer.current === transfer) {
          setSafeTxError(error)
        }
      })
  }, [recipients, txNonce, setNonce, balances, scope, safeSDK, setSafeTx, setSafeTxError])

  return (
    <ReviewTransaction onSubmit={onSubmit}>
      {recipients.length > 1 && (
        <div className="flex flex-col gap-4">
          {recipients.map((recipient, index) => (
            <Fragment key={`${recipient.recipient}_${index}`}>
              {index > 0 && <Separator />}
              <ReviewRecipientRow params={recipient} name={`Recipient ${index + 1}`} />
            </Fragment>
          ))}
        </div>
      )}

      {recipients.length > 1 && <Separator />}

      {children}
    </ReviewTransaction>
  )
}

export default ReviewTokenTransfer
