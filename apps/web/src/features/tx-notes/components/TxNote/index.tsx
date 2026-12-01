import type { ReactElement } from 'react'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'
import { AppRoutes } from '@/config/routes'
import EthHashInfo from '@/components/common/EthHashInfo'
import PrivateNote from '../PrivateNote'
import {
  HIDDEN_NOTE,
  NOTE_DELETE_WINDOW_MS,
  usePrivateNote,
  usePrivateNotesPrototype,
} from '../../public/services/privateNotesPrototype'

const WorkspaceNote = ({ txId }: { txId: string | undefined }): ReactElement | null => {
  const note = usePrivateNote(txId)
  const { deleteNote } = usePrivateNotesPrototype()

  if (!txId || !note) return null
  if (note === HIDDEN_NOTE) return <PrivateNote variant="hidden" upgradeHref={AppRoutes.spaces.plans} />

  return (
    <PrivateNote
      variant="private"
      text={note.text}
      author={note.author}
      createdAt={note.createdAt}
      deleteUntil={note.isMine ? note.createdAt + NOTE_DELETE_WINDOW_MS : undefined}
      onDelete={() => deleteNote(txId)}
    />
  )
}

const PublicNote = ({ txDetails }: { txDetails: TransactionDetails }): ReactElement | null => {
  if (!txDetails.note) return null

  const creator =
    isMultisigDetailedExecutionInfo(txDetails.detailedExecutionInfo) && txDetails.detailedExecutionInfo.proposer

  return (
    <PrivateNote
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

/** The transaction's notes: the Workspace's note, then the public note stored with the transaction */
export default function TxNote({ txDetails }: { txDetails: TransactionDetails | undefined }) {
  const workspaceNote = usePrivateNote(txDetails?.txId)

  if (!workspaceNote && !txDetails?.note) return null

  return (
    <div className="flex flex-col gap-2">
      <WorkspaceNote txId={txDetails?.txId} />
      {txDetails && <PublicNote txDetails={txDetails} />}
    </div>
  )
}
