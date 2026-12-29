import { useContext, type ReactElement, type PropsWithChildren } from 'react'
import type {
  MultiTokenTransferParams,
  TokenTransferParams,
} from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import { TokenTransferType } from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import ReviewTokenTransfer from '@/components/tx-flow/flows/TokenTransfer/ReviewTokenTransfer'
import { TxFlowContext, type TxFlowContextType } from '../../TxFlowProvider'
import ReviewSpendingLimitTx from '@/features/spending-limits/public/components/ReviewSpendingLimitTx'
import { useDraftTransferGuardCheck } from './useDraftTransferGuardCheck'
import { useVisibleTokens } from './utils'

/** A spending limit transfer never becomes a Safe transaction, so its review checks the same draft as the form. */
const CheckedSpendingLimitReview = ({
  transfer,
  onSubmit,
}: {
  transfer: TokenTransferParams
  onSubmit: () => void
}) => {
  const { tokens } = useVisibleTokens()
  useDraftTransferGuardCheck([transfer], tokens, TokenTransferType.spendingLimit)

  return <ReviewSpendingLimitTx params={transfer} onSubmit={onSubmit} />
}

const ReviewTokenTx = (props: PropsWithChildren<{ onSubmit: () => void; txNonce?: number }>): ReactElement => {
  const { data } = useContext(TxFlowContext) as TxFlowContextType<MultiTokenTransferParams>
  const isSpendingLimitTx = data?.type === TokenTransferType.spendingLimit

  return isSpendingLimitTx && data?.recipients.length === 1 ? (
    // TODO: Allow batched spending limit txs
    <CheckedSpendingLimitReview transfer={data.recipients[0]} onSubmit={props.onSubmit} />
  ) : (
    <ReviewTokenTransfer params={data} {...props} />
  )
}

export default ReviewTokenTx
