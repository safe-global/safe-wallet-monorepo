export type {
  GasPayerChoice,
  GasTokenOption,
  NetworkFee,
  OutgoingLine,
  FeePayerControl,
  FeePayerFooter,
  FeePayerView,
  GasTokenLockReason,
} from '@safe-global/views/features/fee-payment/types'

export type FeePayerPlanState = 'FREE' | 'PRO_SPONSORING_WITHHELD' | 'PRO_SPONSORED_LEFT' | 'PRO_NO_SPONSORED'
