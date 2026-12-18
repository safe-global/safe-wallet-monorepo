import { useContext } from 'react'
import { useCurrentChain } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { createUpdateSafeTxs } from '@/services/tx/safeUpdateParams'
import { createMultiSendCallOnlyTx, createTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import ReviewTransaction, { type ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'

export const UpdateSafeReview = (props: ReviewTransactionProps) => {
  const { safe, safeLoaded } = useSafeInfo()
  const chain = useCurrentChain()
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()

  useAsync(async () => {
    if (!chain || !safeLoaded || !safeSDK) {
      return
    }

    // Route every failure to setSafeTxError — an uncaught throw here would leave the
    // review screen on its loading spinner forever.
    try {
      const txs = await createUpdateSafeTxs(safe, chain)
      const safeTx = await (txs.length > 1 ? createMultiSendCallOnlyTx(txs) : createTx(txs[0]))
      setSafeTx(safeTx)
    } catch (error) {
      setSafeTxError(asError(error))
    }
  }, [safe, safeLoaded, chain, safeSDK, setSafeTx, setSafeTxError])

  return <ReviewTransaction {...props} />
}
