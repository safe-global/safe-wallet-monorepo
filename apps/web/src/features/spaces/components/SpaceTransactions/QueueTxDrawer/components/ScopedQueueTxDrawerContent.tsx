import { memo, useCallback, type ReactElement } from 'react'
import {
  QueueTxDrawerContent,
  type QueueTxDrawerContentProps,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/QueueTxDrawer'
import type { QueueTxParty } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { useHnQueueAssessmentResult } from '@/features/hypernative/public/hooks/useHnQueueAssessmentResult'
import { useHypernativeOAuth } from '@/features/hypernative/public/hooks/useHypernativeOAuth'
import { useShowHypernativeAssessment } from '@/features/hypernative/public/hooks/useShowHypernativeAssessment'
import { usePolicyGuardTransaction } from '@/features/policy-guard/public/hooks/usePolicyGuardTransaction'
import { useAppSelector } from '@/store'
import { selectPendingTxById } from '@/store/pendingTxsSlice'
import { getSafeTxHashFromTxId } from '@/utils/transactions'
import { HexEncodedData } from '@/components/transactions/HexEncodedData'
import CopyButton from '@/components/common/CopyButton'
import Track from '@/components/common/Track'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import PolicyGuardRules from '../../../Policies/PolicyGuardRules'
import { useSpaceMembersByStatus } from '../../../../public/hooks/useSpaceMembers'
import QueueTxDetails from '../../QueueTxDetails'
import RowActionsMenu from '../../RowActionsMenu'
import { getNonce, QUEUE_DRAWER_ENTRY_POINT, type SignerWallets } from '../../utils'
import { useIsNonceExecutingElsewhere } from '../../PendingRowAction'
import { getSimulationCheck, useDrawerSimulation, type DrawerSimulationState } from '../hooks/useDrawerSimulation'
import { useNestedTxSlot } from '../hooks/useNestedTxSlot'
import { useQueueTxDrawerModel } from '../hooks/useQueueTxDrawerModel'
import type { QueueTxEntry } from '../types'
import { getActionHint, getDrawerAction, type DrawerAction } from '../utils/actions'
import { getDrawerLink } from '../utils/link'
import { getNotify, withNotify } from '../utils/notify'
import { getHypernativeCheck, getSecurityVerdict, type CheckState } from '../utils/security'
import DrawerHypernative from './DrawerHypernative'
import DrawerParty from './DrawerParty'
import DrawerPrimaryAction from './DrawerPrimaryAction'
import DrawerSimulation from './DrawerSimulation'

const renderHexData = (hex: string) => <HexEncodedData hexData={hex} />

/** The checks that count toward the Security verdict */
const getSecurityChecks = ({
  showHypernative,
  isAuthenticated,
  assessment,
  simulation,
}: {
  showHypernative: boolean
  isAuthenticated: boolean
  assessment: Parameters<typeof getHypernativeCheck>[0]
  simulation: DrawerSimulationState
}): CheckState[] => [
  ...(showHypernative ? [isAuthenticated ? getHypernativeCheck(assessment) : ('notRun' as const)] : []),
  getSimulationCheck(simulation),
]

/** Whether the action has a button: expired and blocked have none, and go-to needs the transaction to open */
const hasPrimaryAction = (action: DrawerAction, onGoTo?: () => void): boolean =>
  action.kind !== 'expired' && action.kind !== 'blocked' && (action.kind !== 'goTo' || !!onGoTo)

type ScopedQueueTxDrawerContentProps = Pick<
  QueueTxDrawerContentProps,
  'navigation' | 'sections' | 'onToggleSections' | 'linkCopied' | 'onCopyLink'
> & {
  entry: QueueTxEntry
  all: QueueTxEntry[]
  signers: SignerWallets
  onOpen: (txId: string) => void
}

/** The drawer's content for one transaction. Rendered inside that transaction's SafeScope. */
const ScopedQueueTxDrawerContent = ({
  entry,
  all,
  signers,
  onOpen,
  ...content
}: ScopedQueueTxDrawerContentProps): ReactElement => {
  const { chainId, safeAddress } = entry
  const tx = entry.item.transaction
  const spaceId = useUrlSpaceId()
  useTrackOnce(SPACE_EVENTS.QUEUE_DRAWER_VIEWED, { workspace_id: spaceId, tx_type: tx.txInfo.type })
  const { model, details, expired } = useQueueTxDrawerModel({ entry, all, signers, onOpen })
  const nested = useNestedTxSlot({ tx, details, detailsFailed: !!model.detailsError, chainId, spaceId })
  const pendingTx = useAppSelector((state) => selectPendingTxById(state, tx.id))
  const { activeMembers } = useSpaceMembersByStatus()
  const nonceTaken = useIsNonceExecutingElsewhere(tx.id, chainId, safeAddress, getNonce(tx))

  const safeTxHash = getSafeTxHashFromTxId(tx.id)
  const showHypernative = useShowHypernativeAssessment() && !!safeTxHash
  const assessment = useHnQueueAssessmentResult(safeTxHash)
  const { isAuthenticated } = useHypernativeOAuth()
  const simulation = useDrawerSimulation(details)
  const checks = getSecurityChecks({ showHypernative, isAuthenticated, assessment, simulation })
  const policyGuardTransaction = usePolicyGuardTransaction(details)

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
  const hasPrimary = hasPrimaryAction(action, onGoTo)

  const renderParty = useCallback(
    (party: QueueTxParty, options?: { inline?: boolean; tag?: string }) => (
      <DrawerParty party={party} chainId={chainId} inline={options?.inline} tag={options?.tag} />
    ),
    [chainId],
  )

  const renderCopy = useCallback(
    (text: string) => (
      <Track {...SPACE_EVENTS.QUEUE_DRAWER_DATA_COPIED} mixpanelParams={{ workspace_id: spaceId }}>
        <CopyButton text={text} />
      </Track>
    ),
    [spaceId],
  )

  return (
    <QueueTxDrawerContent
      {...content}
      model={{
        ...model,
        hint: getActionHint(action),
        signatures: withNotify(model.signatures, (address) =>
          getNotify({
            address,
            members: activeMembers,
            title: model.header.title,
            link: getDrawerLink(window.location.href, tx.id),
          }),
        ),
      }}
      renderParty={renderParty}
      renderHexData={renderHexData}
      renderCopy={renderCopy}
      slots={{
        typeIcon: <QueueTxDetails.TypeIcon tx={tx} />,
        policyConfigurations: policyGuardTransaction && <PolicyGuardRules transaction={policyGuardTransaction} />,
        nested,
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
            entryPoint={QUEUE_DRAWER_ENTRY_POINT}
          />
        ),
      }}
    />
  )
}

export default memo(ScopedQueueTxDrawerContent)
