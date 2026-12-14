import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { validateTxSignatures } from '@/services/tx/executionPreChecks'
import { paysUntrustedRefund } from '@/features/fee-payment/public/utils/paysUntrustedRefund'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { useContext } from 'react'

export const useValidateTxData = (txId?: string) => {
  const { safeTx } = useContext(SafeTxContext)

  const sdk = useSafeSDK()

  return useAsync(async () => {
    if (!sdk || !safeTx) {
      return
    }
    // Validate hash
    const computedSafeTxHash = await sdk.getTransactionHash(safeTx)

    if (txId && txId.slice(-66) !== computedSafeTxHash) {
      return 'The transaction data does not match its safeTxHash'
    }

    if (paysUntrustedRefund(safeTx.data)) {
      const { refundReceiver } = safeTx.data
      const payee = sameAddress(refundReceiver, ZERO_ADDRESS) ? 'whoever executes it' : refundReceiver
      return `This transaction pays a gas refund from the Safe to ${payee}. Only refunds to a Safe fee collector can be signed or executed.`
    }

    // Validate non-1271 signatures locally (shared with the GS026 pre-checks)
    return validateTxSignatures(safeTx, computedSafeTxHash)
  }, [sdk, safeTx, txId])
}
