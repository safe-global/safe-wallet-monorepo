import { useCallback, useContext, type ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { CANCEL_LABEL } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import {
  CANCEL_SAME_NONCE_NOTE,
  CANCEL_SUMMARY_DESCRIPTION,
  CANCEL_SUMMARY_TITLE,
  INVALIDATED_ROOT_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { TxFlowContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import ReviewTransaction, { type ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import AllowlistTransactionCalls from '../RecipientAllowlistFlow/ReviewStep/AllowlistTransactionCalls'
import type { CancelAllowlistFlowData } from './types'
import { useBuildCancelAllowlistTransaction } from './useBuildCancelAllowlistTransaction'

/** The cancel of a requested edit or removal: review, then the standard sign and execute steps. */
const ReviewCancelAllowlist = ({ children, ...props }: ReviewTransactionProps): ReactElement => {
  const { data } = useContext<TxFlowContextType<CancelAllowlistFlowData>>(TxFlowContext)
  const { safeTx } = useContext(SafeTxContext)
  const {
    change = 'edit',
    root = '',
    configurations,
    guardAddress = '',
    nonce,
  }: Partial<CancelAllowlistFlowData> = data ?? {}
  useBuildCancelAllowlistTransaction(guardAddress, root, nonce)

  const describeRoot = useCallback(
    (invalidated: string) =>
      invalidated.toLowerCase() === root.toLowerCase() ? INVALIDATED_ROOT_LABEL[change] : undefined,
    [root, change],
  )
  const description =
    nonce === undefined
      ? CANCEL_SUMMARY_DESCRIPTION[change]
      : `${CANCEL_SUMMARY_DESCRIPTION[change]} ${CANCEL_SAME_NONCE_NOTE}`

  return (
    <ReviewTransaction {...props} title={CANCEL_LABEL[change]} withDecodedData={false} withMultisend={false}>
      <StatusAlert
        tone="info"
        title={CANCEL_SUMMARY_TITLE[change]}
        description={description}
        data-testid="cancel-allowlist-summary"
      />
      {children}
      <AllowlistTransactionCalls
        safeTx={safeTx}
        invalidatedConfigurations={configurations}
        describeRoot={describeRoot}
      />
    </ReviewTransaction>
  )
}

export default ReviewCancelAllowlist
