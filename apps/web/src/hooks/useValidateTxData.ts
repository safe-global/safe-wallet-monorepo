import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { validateTxSignatures } from '@/services/tx/executionPreChecks'
import { findUntrustedRefund, type Refund } from '@/features/fee-payment/public/utils/findUntrustedRefund'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { useContext } from 'react'

const untrustedRefundMessage = ({ refundReceiver }: Refund): string => {
  const payee = !refundReceiver || sameAddress(refundReceiver, ZERO_ADDRESS) ? 'whoever executes it' : refundReceiver
  return `This transaction pays a gas refund to ${payee}. Only refunds to a Safe fee collector can be signed or executed. Reject this transaction or replace it with one without a refund.`
}

export const useValidateTxData = (txId?: string) => {
  const { safeTx } = useContext(SafeTxContext)

  const sdk = useSafeSDK()

  return useAsync(async () => {
    if (!safeTx) {
      return
    }

    const untrustedRefund = findUntrustedRefund(safeTx.data)
    if (untrustedRefund) {
      return untrustedRefundMessage(untrustedRefund)
    }

    if (!sdk) {
      return
    }
    // Validate hash
    const computedSafeTxHash = await sdk.getTransactionHash(safeTx)

    if (txId && txId.slice(-66) !== computedSafeTxHash) {
      return 'The transaction data does not match its safeTxHash'
    }

    // Validate non-1271 signatures locally (shared with the GS026 pre-checks)
    return validateTxSignatures(safeTx, computedSafeTxHash)
  }, [sdk, safeTx, txId])
}
