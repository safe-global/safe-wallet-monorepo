import { useCallback, type ReactElement } from 'react'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { useSpaceTransactionsDeleteNoteV1Mutation } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'
import EthHashInfo from '@/components/common/EthHashInfo'
import { useHasFeature } from '@/hooks/useChains'
import { logError } from '@/services/exceptions'
import { useAppDispatch } from '@/store'
import { showNotification } from '@/store/notificationsSlice'
import { TX_NOTE_EVENTS } from '@/services/analytics/events/tx-notes'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { UpgradeLocation } from '@/services/analytics/mixpanel-events'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import NoteBlock from '../NoteBlock'
import PublicNote from '../PublicNote'
import { useWorkspaceNote } from '../../public/hooks/useWorkspaceNote'
import { getNoteAuthor, getNoteCreatedAt, getPlansHref, noteEventProps, notesUpgradePrompt } from '../../utils'
import { WORKSPACE_NOTE_DELETE_WINDOW_MS } from '../../constants'
import { trackNotesUpgradeClick } from '../../services/noteTracking'

const WorkspaceNote = ({ txDetails }: { txDetails: TransactionDetails | undefined }): ReactElement | null => {
  const { note, noteRef } = useWorkspaceNote(txDetails)
  const [deleteNote] = useSpaceTransactionsDeleteNoteV1Mutation()
  const dispatch = useAppDispatch()
  const chainId = noteRef?.chainId ?? ''
  const prompt = notesUpgradePrompt(UpgradeLocation.TX_DETAILS_NOTE, chainId, false)
  useTrackOnce(TX_NOTE_EVENTS.WORKSPACE_NOTE_VIEWED, noteEventProps(chainId, true), note?.hidden === false)
  useTrackOnce(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt, note?.hidden === true)

  const onDelete = useCallback(async () => {
    if (!noteRef) {
      return
    }
    try {
      await deleteNote(noteRef).unwrap()
    } catch (error) {
      logError(ErrorCodes._823, error)
      dispatch(
        showNotification({
          message: 'The note could not be deleted. Its delete window may have passed.',
          variant: 'error',
          groupKey: 'workspace-note-delete-failed',
        }),
      )
    }
  }, [noteRef, deleteNote, dispatch])

  if (!note || !noteRef) {
    return null
  }
  if (note.hidden) {
    return (
      <NoteBlock
        variant="hidden"
        upgradeHref={getPlansHref(noteRef.spaceId)}
        onUpgradeClick={() => trackNotesUpgradeClick(prompt)}
      />
    )
  }

  const createdAt = getNoteCreatedAt(note)
  const isExecuted = !!txDetails?.executedAt
  const canDelete = note.isMine && !isExecuted && createdAt !== undefined

  return (
    <NoteBlock
      variant="workspace"
      text={note.text ?? ''}
      author={getNoteAuthor(note)}
      createdAt={createdAt}
      deleteUntil={canDelete ? createdAt + WORKSPACE_NOTE_DELETE_WINDOW_MS : undefined}
      onDelete={onDelete}
    />
  )
}

const PublicNoteBlock = ({ txDetails }: { txDetails: TransactionDetails }): ReactElement | null => {
  if (!txDetails.note) {
    return null
  }

  const execution = txDetails.detailedExecutionInfo
  const creator = isMultisigDetailedExecutionInfo(execution) && (execution.proposedByDelegate ?? execution.proposer)

  return (
    <NoteBlock
      variant="public"
      text={txDetails.note}
      author={
        creator ? (
          <EthHashInfo avatarSize={16} address={creator.value} showName onlyName showCopyButton={false} />
        ) : (
          'transaction creator'
        )
      }
    />
  )
}

/** The Workspace's note, then the public note stored with the transaction */
const TxNotes = ({ txDetails }: { txDetails: TransactionDetails | undefined }): ReactElement | null => {
  const { note: workspaceNote } = useWorkspaceNote(txDetails)

  if (!workspaceNote && !txDetails?.note) {
    return null
  }

  return (
    <div className="flex flex-col gap-2">
      <WorkspaceNote txDetails={txDetails} />
      {txDetails && <PublicNoteBlock txDetails={txDetails} />}
    </div>
  )
}

export default function TxNote({ txDetails }: { txDetails: TransactionDetails | undefined }) {
  const isWorkspaceNotes = useHasFeature(FEATURES.WORKSPACE_NOTES) === true

  return isWorkspaceNotes ? <TxNotes txDetails={txDetails} /> : <PublicNote txDetails={txDetails} />
}
