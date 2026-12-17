import type {
  TransactionDetails,
  ProposeTransactionDto,
  NestedTransactionDto,
  Operation,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { cgwApi } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { cgwApi as workspaceNotesApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'
import type { SerializedError } from '@reduxjs/toolkit'
import type { SafeTransaction } from '@safe-global/types-kit'
import { getStoreInstance } from '@/store'
import { showNotification } from '@/store/notificationsSlice'
import { Errors, logError } from '@/services/exceptions'
import { asError, getHttpStatusFromError } from '@safe-global/utils/services/exceptions/utils'
import type { WorkspaceNoteProposal } from '@/features/tx-notes/public/types'
import type { NestedTxEnvelope } from './nestedTxEnvelope'
import type { DeclaredAttribution } from '@safe-global/utils/utils/declaredAttribution'

const toNestedTransactionDto = (envelope: NestedTxEnvelope): NestedTransactionDto => ({
  to: envelope.to,
  value: envelope.value,
  data: envelope.data || undefined,
  operation: envelope.operation as Operation,
  safeTxGas: envelope.safeTxGas,
  baseGas: envelope.baseGas,
  gasPrice: envelope.gasPrice,
  gasToken: envelope.gasToken,
  refundReceiver: envelope.refundReceiver,
  nonce: String(envelope.nonce),
})

// Unauthenticated, plan without notes, not a member or Safe not in the Workspace, note already on it, route missing, rate limit.
// Not 422: CGW also returns it when the queue service rejects the proposal, and a plain retry would fail the same way.
const NOTE_REFUSAL_STATUSES = [401, 402, 403, 404, 409, 429]

const isNoteRefused = (error: FetchBaseQueryError | SerializedError | undefined): boolean => {
  const status = getHttpStatusFromError(error)
  return status !== undefined && NOTE_REFUSAL_STATUSES.includes(status)
}

const notifyNoteNotSaved = () => {
  getStoreInstance().dispatch(
    showNotification({
      message: 'The transaction was created without its Workspace note.',
      variant: 'warning',
      groupKey: 'workspace-note-not-saved',
    }),
  )
}

/** Proposes with the note through the Workspace; undefined when the note is refused, so the caller proposes without it */
const proposeWithWorkspaceNote = async (
  chainId: string,
  safeAddress: string,
  proposeTransactionDto: ProposeTransactionDto,
  { spaceId, text }: WorkspaceNoteProposal,
): Promise<TransactionDetails | undefined> => {
  const result = await getStoreInstance().dispatch(
    workspaceNotesApi.endpoints.spaceTransactionsProposeTransactionV1.initiate(
      {
        spaceId,
        chainId,
        safeAddress,
        spaceProposeTransactionDto: { ...proposeTransactionDto, workspaceNote: text },
      },
      { track: false },
    ),
  )

  if ('error' in result) {
    if (!isNoteRefused(result.error)) {
      throw asError(result.error)
    }
    logError(Errors._824, result.error)
    return undefined
  }

  // The transaction was proposed; CGW reports a note it could not save as null
  if (!result.data.workspaceNote) {
    notifyNoteNotSaved()
  }
  return result.data
}

const proposeTx = async (
  chainId: string,
  safeAddress: string,
  sender: string,
  tx: SafeTransaction,
  safeTxHash: string,
  {
    declared,
    origin,
    nestedTransaction,
    workspaceNote,
  }: {
    declared: DeclaredAttribution | undefined
    origin?: string
    nestedTransaction?: NestedTxEnvelope
    workspaceNote?: WorkspaceNoteProposal
  },
): Promise<TransactionDetails> => {
  const signatures = tx.signatures.size > 0 ? tx.encodedSignatures() : undefined

  const proposeTransactionDto: ProposeTransactionDto = {
    to: tx.data.to,
    value: tx.data.value?.toString() ?? '0',
    data: tx.data.data || undefined,
    nonce: tx.data.nonce.toString(),
    operation: tx.data.operation as Operation,
    safeTxGas: tx.data.safeTxGas?.toString() ?? '0',
    baseGas: tx.data.baseGas?.toString() ?? '0',
    gasPrice: tx.data.gasPrice?.toString() ?? '0',
    gasToken: tx.data.gasToken,
    refundReceiver: tx.data.refundReceiver,
    safeTxHash,
    sender,
    signature: signatures,
    origin,
    ...(nestedTransaction && { nestedTransaction: toNestedTransactionDto(nestedTransaction) }),
    ...(declared && { declared }),
  }

  let noteRefused = false
  if (workspaceNote) {
    const proposedTx = await proposeWithWorkspaceNote(chainId, safeAddress, proposeTransactionDto, workspaceNote)
    if (proposedTx) {
      return proposedTx
    }
    noteRefused = true
  }

  const store = getStoreInstance()

  const result = await store.dispatch(
    cgwApi.endpoints.transactionsProposeTransactionV1.initiate({
      chainId,
      safeAddress,
      proposeTransactionDto,
    }),
  )

  if ('error' in result) {
    throw asError(result.error)
  }

  if (noteRefused) {
    notifyNoteNotSaved()
  }

  return result.data
}

export default proposeTx
