import type { QueueTxAlert, QueueTxConflicts } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import {
  TypeSectionKind,
  type TypeSectionProps,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import {
  CONFIGURATION_UNAVAILABLE_DESCRIPTION,
  CONFIGURATION_UNAVAILABLE_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { isMultisigExecutionInfo } from '@/utils/transaction-guards'
import { getSignedProgress } from '../../SignersTooltip/utils'
import { getBlockedByHint, getNonce, WARNING_LABELS } from '../../utils'
import type { NativeCurrency, QueueTxEntry } from '../types'
import { getTxHeadline } from './headline'

const sameScope = (a: QueueTxEntry, b: QueueTxEntry): boolean => a.scopeKey === b.scopeKey

/** The transactions of the same Safe and chain at a nonce, the preferred status first */
const atNonce = (entry: QueueTxEntry, all: QueueTxEntry[], nonce: number): QueueTxEntry[] =>
  all.filter((other) => sameScope(entry, other) && getNonce(other.item.transaction) === nonce)

type ConflictArgs = {
  entry: QueueTxEntry
  all: QueueTxEntry[]
  native?: NativeCurrency
  onOpen: (txId: string) => void
}

export const getConflicts = (args: ConflictArgs): QueueTxConflicts => ({
  runsAfter: getRunsAfter(args),
  sameNonce: getSameNonce(args),
})

/** The earlier nonce this transaction waits for, and the transaction there that holds it up */
const getRunsAfter = ({ entry, all, native, onOpen }: ConflictArgs): QueueTxConflicts['runsAfter'] => {
  const nonce = getNonce(entry.item.transaction)
  const { nextNonce, nextStatus } = entry
  if (nonce === undefined || nextNonce === undefined || nonce <= nextNonce) {
    return undefined
  }
  const blockers = atNonce(entry, all, nextNonce)
  const blocker = blockers.find((other) => other.status === nextStatus) ?? blockers[0]
  return {
    nonce: nextNonce,
    earlier: nonce - nextNonce,
    blocked: entry.status !== 'sign',
    // The footer hint says why; the row only names the blocker
    detail: blocker ? getTxHeadline(blocker.item.transaction, native) : getBlockedByHint(nextNonce, nextStatus),
    onOpen: blocker ? () => onOpen(blocker.item.transaction.id) : undefined,
  }
}

/** The other transactions competing for this one's nonce */
const getSameNonce = ({ entry, all, native, onOpen }: ConflictArgs): QueueTxConflicts['sameNonce'] => {
  const tx = entry.item.transaction
  const nonce = getNonce(tx)
  if (nonce === undefined) {
    return []
  }
  return atNonce(entry, all, nonce)
    .filter((other) => other.item.transaction.id !== tx.id)
    .map((other) => {
      const info = other.item.transaction.executionInfo
      return {
        id: other.item.transaction.id,
        nonce,
        label: getTxHeadline(other.item.transaction, native),
        signatures: isMultisigExecutionInfo(info)
          ? getSignedProgress(info.confirmationsSubmitted, info.confirmationsRequired)
          : '',
        onOpen: () => onOpen(other.item.transaction.id),
      }
    })
}

/** Whether a policy guard call of the section requests configurations the drawer can't show */
const hasMissingConfiguration = (typeSection?: TypeSectionProps): boolean => {
  if (typeSection?.kind === TypeSectionKind.CONTRACT_CALL) {
    return typeSection.policyConfigurations?.state === 'unavailable'
  }
  return (
    typeSection?.kind === TypeSectionKind.BATCH &&
    typeSection.actions.state === 'ready' &&
    typeSection.actions.items.some(({ policyConfigurations }) => policyConfigurations?.state === 'unavailable')
  )
}

export const getAlerts = ({
  warnings,
  typeSection,
}: {
  warnings: string[]
  typeSection?: TypeSectionProps
}): QueueTxAlert[] => {
  return [
    ...(hasMissingConfiguration(typeSection)
      ? [
          {
            id: CONFIGURATION_UNAVAILABLE_TITLE,
            tone: 'warning' as const,
            title: CONFIGURATION_UNAVAILABLE_TITLE,
            description: CONFIGURATION_UNAVAILABLE_DESCRIPTION,
          },
        ]
      : []),
    ...(warnings.includes(WARNING_LABELS.expired)
      ? [
          {
            id: WARNING_LABELS.expired,
            tone: 'warning' as const,
            title: WARNING_LABELS.expired,
            description: 'It can no longer fill. Reject or delete it to free the nonce.',
          },
        ]
      : []),
  ]
}
