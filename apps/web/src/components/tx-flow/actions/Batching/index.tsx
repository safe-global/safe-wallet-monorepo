import { useContext, type SyntheticEvent } from 'react'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'
import { isDelegateCall as checkIsDelegateCall } from '@/services/tx/tx-sender/sdk'
import { TxModalContext } from '@/components/tx-flow'
import { TxFlowContext } from '../../TxFlowProvider'
import useIsCounterfactualSafe from '@/features/counterfactual/public/hooks/useIsCounterfactualSafe'
import { useUpdateBatch } from '@/features/batching/public/hooks/useDraftBatch'
import type { SlotComponentProps } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { withSlot } from '@/components/tx-flow/slots/withSlot'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import { Errors, logError } from '@/services/exceptions'
import SplitMenuButton from '@safe-global/views/components/common/SplitMenuButton'
import { BATCH_EVENTS } from '@/services/analytics/events/batching'
import { trackEvent } from '@/services/analytics'
import { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import { Separator } from '@safe-global/views/components/ui/separator'
import { isMultiSendCalldata } from '@/utils/transaction-calldata'
import { SafeAppsName } from '@/config/constants'
import { useHasFeature } from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useAppDispatch } from '@/store'
import { showNotification } from '@/store/notificationsSlice'
import { useGetWorkspaceNoteProposal } from '@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'

export const Batching = ({
  onSubmit,
  onSubmitSuccess,
  options = [],
  onChange,
  disabled = false,
  slotId,
  txPreview,
}: SlotComponentProps<SlotName.ComboSubmit>) => {
  const { setTxFlow } = useContext(TxModalContext)
  const [addToBatch] = useUpdateBatch()
  const dispatch = useAppDispatch()
  const getWorkspaceNote = useGetWorkspaceNoteProposal()
  const { safeTx } = useContext(SafeTxContext)
  const { isSubmitDisabled, setIsSubmitLoading, isSubmitLoading, setSubmitError, setIsRejectedByUser } =
    useContext(TxFlowContext)

  const handleSubmit = async (e: SyntheticEvent) => {
    e.preventDefault()

    if (!safeTx) {
      return
    }

    onSubmit?.()

    trackEvent(BATCH_EVENTS.BATCH_APPEND)

    setIsSubmitLoading(true)
    setIsRejectedByUser(false)
    setSubmitError(undefined)

    try {
      await addToBatch(safeTx, txPreview?.txInfo.type)
    } catch (_err) {
      const err = asError(_err)
      logError(Errors._819, err)
      setSubmitError(err)

      setIsSubmitLoading(false)
      return
    }

    onSubmitSuccess?.({ isExecuted: false })

    // A batch item is never proposed, so the note is dropped; the batch gets its own note when confirmed
    if (getWorkspaceNote()) {
      dispatch(
        showNotification({
          message: 'The transaction note was not added to the batch. Write it when you confirm the batch.',
          variant: 'warning',
          groupKey: 'workspace-note-not-batched',
        }),
      )
    }

    setIsSubmitLoading(false)

    setTxFlow(undefined)
  }

  return (
    <div>
      <Separator bleed="6" />

      <TxCardActions>
        <SplitMenuButton
          onClick={(_, e) => handleSubmit(e)}
          selected={slotId}
          onChange={({ id }) => onChange(id)}
          options={options}
          disabled={isSubmitDisabled || disabled}
          loading={isSubmitLoading}
        />
      </TxCardActions>
    </div>
  )
}

const useShouldRegisterSlot = () => {
  const isCounterfactualSafe = useIsCounterfactualSafe()
  const { isBatch, isProposing, willExecuteThroughRole, isCreation, isBatchable, data } = useContext(TxFlowContext)
  const isOwner = useIsSafeOwner()
  const { safeTx } = useContext(SafeTxContext)
  const isDelegateCall = safeTx ? checkIsDelegateCall(safeTx) : false
  const isMultiSend = Boolean(safeTx && isMultiSendCalldata(safeTx?.data.data))
  const isFromTxBuilder = data?.app?.name === SafeAppsName.TRANSACTION_BUILDER
  const isBatchingEnabled = useHasFeature(FEATURES.BATCHING) === true

  return (
    isBatchingEnabled &&
    isOwner &&
    isCreation &&
    !isBatch &&
    !isCounterfactualSafe &&
    !willExecuteThroughRole &&
    !isProposing &&
    (!isDelegateCall || (isMultiSend && isFromTxBuilder)) &&
    isBatchable
  )
}

const BatchingSlot = withSlot({
  Component: Batching,
  label: 'Add to batch',
  slotName: SlotName.ComboSubmit,
  id: 'batching',
  useSlotCondition: useShouldRegisterSlot,
})

export default BatchingSlot
