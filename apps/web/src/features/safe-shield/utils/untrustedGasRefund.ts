import type { SafeTransaction } from '@safe-global/types-kit'
import { type AnalysisResult, Severity, ThreatStatus } from '@safe-global/utils/features/safe-shield/types'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { findUntrustedRefund } from '@/features/fee-payment/public/utils/findUntrustedRefund'

export type UntrustedGasRefundResult = AnalysisResult<ThreatStatus.UNTRUSTED_GAS_REFUND>

const REFUND_RISK = 'The refund can be far higher than the real gas cost, and it is paid even if the transaction fails.'

export const getUntrustedGasRefundResult = (
  safeTx: SafeTransaction | undefined,
): UntrustedGasRefundResult | undefined => {
  if (!safeTx) {
    return undefined
  }

  const refund = findUntrustedRefund(safeTx.data)
  if (!refund) {
    return undefined
  }

  if (refund.kind === 'unreadable') {
    return {
      severity: Severity.CRITICAL,
      type: ThreatStatus.UNTRUSTED_GAS_REFUND,
      title: 'Gas refund could not be verified',
      description: `This transaction executes a nested Safe transaction whose gas refund Safe Shield can't read. It may pay a refund to an address that is not a Safe fee collector. ${REFUND_RISK}`,
    }
  }

  const { refundReceiver, nested } = refund
  const paysExecutor = !refundReceiver || sameAddress(refundReceiver, ZERO_ADDRESS)
  const payer = nested ? 'A Safe transaction nested in this one' : 'This transaction'
  const payee = paysExecutor
    ? 'whoever executes it, not to a Safe fee collector'
    : 'an address that is not a Safe fee collector'

  return {
    severity: Severity.CRITICAL,
    type: ThreatStatus.UNTRUSTED_GAS_REFUND,
    title: 'Gas refund to an unknown address',
    description: `${payer} pays a gas refund to ${payee}. ${REFUND_RISK}`,
    ...(!paysExecutor && { addresses: [{ address: refundReceiver }] }),
  }
}
