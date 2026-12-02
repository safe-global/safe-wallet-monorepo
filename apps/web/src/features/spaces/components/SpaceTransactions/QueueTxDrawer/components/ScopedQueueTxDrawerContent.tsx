import { memo, useCallback, type ReactElement } from 'react'
import {
  QueueTxDrawerContent,
  type QueueTxDrawerContentProps,
  type QueueTxParty,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer'
import { useHnQueueAssessmentResult } from '@/features/hypernative/public/hooks/useHnQueueAssessmentResult'
import { useHypernativeOAuth } from '@/features/hypernative/public/hooks/useHypernativeOAuth'
import { useShowHypernativeAssessment } from '@/features/hypernative/public/hooks/useShowHypernativeAssessment'
import { useAppSelector } from '@/store'
import { selectPendingTxById } from '@/store/pendingTxsSlice'
import { getSafeTxHashFromTxId } from '@/utils/transactions'
import QueueTxDetails from '../../QueueTxDetails'
import RowActionsMenu from '../../RowActionsMenu'
import { getNonce, type SignerWallets } from '../../utils'
import { useIsNonceExecutingElsewhere } from '../../PendingRowAction'
import { getSimulationCheck, useDrawerSimulation } from '../hooks/useDrawerSimulation'
import { useQueueTxDrawerModel } from '../hooks/useQueueTxDrawerModel'
import type { QueueTxEntry } from '../types'
import { getActionHint, getDrawerAction } from '../utils/actions'
import { getHypernativeCheck, getSecurityVerdict, type CheckState } from '../utils/security'
import DrawerHypernative from './DrawerHypernative'
import DrawerParty from './DrawerParty'
import DrawerPrimaryAction from './DrawerPrimaryAction'
import DrawerSimulation from './DrawerSimulation'

type ScopedQueueTxDrawerContentProps = Pick<
  QueueTxDrawerContentProps,
  'navigation' | 'sections' | 'onToggleSections' | 'linkCopied' | 'onCopyLink'
> & {
  entry: QueueTxEntry
  all: QueueTxEntry[]
  isComplete: boolean
  signers: SignerWallets
  onOpen: (txId: string) => void
}

/** The drawer's content for one transaction. Rendered inside that transaction's SafeScope. */
const ScopedQueueTxDrawerContent = ({
  entry,
  all,
  isComplete,
  signers,
  onOpen,
  ...content
}: ScopedQueueTxDrawerContentProps): ReactElement => {
  const { chainId, safeAddress } = entry
  const tx = entry.item.transaction
  const { model, details, expired } = useQueueTxDrawerModel({ entry, all, isComplete, signers, onOpen })
  const pendingTx = useAppSelector((state) => selectPendingTxById(state, tx.id))
  const nonceTaken = useIsNonceExecutingElsewhere(tx.id, chainId, safeAddress, getNonce(tx))

  const safeTxHash = getSafeTxHashFromTxId(tx.id)
  const showHypernative = useShowHypernativeAssessment() && !!safeTxHash
  const assessment = useHnQueueAssessmentResult(safeTxHash)
  const { isAuthenticated } = useHypernativeOAuth()
  const simulation = useDrawerSimulation(details)
  // Safenet isn't counted: it has no result yet
  const checks: CheckState[] = [
    ...(showHypernative ? [isAuthenticated ? getHypernativeCheck(assessment) : ('notRun' as const)] : []),
    getSimulationCheck(simulation),
  ]

  const action = getDrawerAction({
    tx,
    status: entry.status,
    nextNonce: entry.nextNonce,
    nextStatus: entry.nextStatus,
    signedOther: entry.signedOther,
    pending: !!pendingTx,
    expired,
    nonceTaken,
  })
  const onGoTo = model.conflicts.runsAfter?.onOpen
  const hasPrimary = action.kind !== 'expired' && action.kind !== 'blocked' && (action.kind !== 'goTo' || !!onGoTo)

  const renderParty = useCallback(
    (party: QueueTxParty, options?: { inline?: boolean; tag?: string }) => (
      <DrawerParty party={party} chainId={chainId} inline={options?.inline} tag={options?.tag} />
    ),
    [chainId],
  )

  return (
    <QueueTxDrawerContent
      {...content}
      model={{ ...model, hint: getActionHint(action) }}
      renderParty={renderParty}
      slots={{
        typeTag: <QueueTxDetails.Type tx={tx} />,
        action: <QueueTxDetails.Summary tx={tx} />,
        security: {
          hypernative:
            showHypernative && safeTxHash ? (
              <DrawerHypernative
                safeTxHash={safeTxHash}
                details={details}
                assessment={assessment}
                isAuthenticated={isAuthenticated}
              />
            ) : undefined,
          simulation: <DrawerSimulation state={simulation} />,
          verdict: getSecurityVerdict(checks),
        },
        primary: hasPrimary ? (
          <DrawerPrimaryAction entry={entry} action={action} pendingTx={pendingTx} onGoTo={onGoTo} />
        ) : undefined,
        menu: (
          <RowActionsMenu
            tx={tx}
            canReject={entry.canReject}
            nonceTaken={nonceTaken}
            labelled={{ variant: hasPrimary ? 'ghost' : 'outline' }}
          />
        ),
      }}
    />
  )
}

export default memo(ScopedQueueTxDrawerContent)
