import type {
  AddressInfo,
  MultisigExecutionDetails,
  Transaction,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type {
  QueueTxSignatureRow,
  QueueTxSignatures,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import type { QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { isMultisigDetailedExecutionInfo, isMultisigExecutionInfo } from '@/utils/transaction-guards'
import { getGaugeTone, getMissingSummary } from '../../SignersTooltip/utils'
import type { SignerWallets } from '../../utils'

/**
 * Whether the user signs through a nested Safe, as far as it is known for all their signer wallets. The check only sees
 * the connected wallet, so with other linked wallets a "no" isn't known: undefined, and no note.
 */
export const getKnownNestedOwner = (
  isNestedOwner: boolean | null | undefined,
  wallets: SignerWallets,
  connected?: string,
): boolean | undefined => {
  if (isNestedOwner === true) {
    return true
  }
  if (isNestedOwner === false && [...wallets].every((wallet) => wallet === connected?.toLowerCase())) {
    return false
  }
  return undefined
}

type ResolveName = (address: string) => string | undefined

const getCreator = (execution: MultisigExecutionDetails, resolveName: ResolveName): string => {
  const proposer = execution.proposedByDelegate ?? execution.proposer
  return proposer ? resolveName(proposer.value) || proposer.name || shortenAddress(proposer.value) : 'Unknown'
}

const getRows = (args: {
  execution: MultisigExecutionDetails
  unsigned: AddressInfo[]
  missing: number
  isYou: (address: string) => boolean
  resolveName: ResolveName
}): QueueTxSignatureRow[] => {
  const { execution, isYou, resolveName } = args
  const party = (address: string, name?: string | null) => ({
    address,
    name: resolveName(address) || name || undefined,
  })
  const confirmations = [...execution.confirmations].sort((a, b) => a.submittedAt - b.submittedAt)
  return [
    { id: 'created', status: 'created', name: getCreator(execution, resolveName) },
    ...confirmations.map(
      ({ signer, submittedAt }): QueueTxSignatureRow => ({
        id: signer.value,
        status: 'signed',
        signer: party(signer.value, signer.name),
        time: formatDateTime(submittedAt),
        you: isYou(signer.value),
      }),
    ),
    ...args.unsigned.map(
      (signer): QueueTxSignatureRow => ({
        id: signer.value,
        status: args.missing > 0 ? 'needed' : 'not-needed',
        signer: party(signer.value, signer.name),
        you: isYou(signer.value),
      }),
    ),
  ]
}

const getProgress = (tx: Transaction, execution?: MultisigExecutionDetails) => {
  if (execution) {
    return { count: execution.confirmations.length, threshold: execution.confirmationsRequired }
  }
  const summary = isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo : undefined
  return { count: summary?.confirmationsSubmitted ?? 0, threshold: summary?.confirmationsRequired ?? 0 }
}

// Only said once the user's wallets and nested Safes are known: without one, they may simply not have connected it
const getNotSignerNote = (args: {
  execution: MultisigExecutionDetails
  wallets: SignerWallets
  isYou: (address: string) => boolean
  isNestedOwner?: boolean
  safeName: string
}): string | undefined => {
  const isSigner = args.execution.signers.some(({ value }) => args.isYou(value)) || args.isNestedOwner !== false
  return args.wallets.size > 0 && !isSigner ? `You aren't a signer of ${args.safeName}.` : undefined
}

/** Who created and signed the transaction, in order, then who hasn't: needed until the threshold is met */
export const getSignatures = (args: {
  tx: Transaction
  details?: TransactionDetails
  detailsLoading: boolean
  status: QueueStatus
  /** The user's wallets, lowercased */
  wallets: SignerWallets
  /** An address book or Safe name for an address */
  resolveName: ResolveName
  safeName: string
  /** The user signs through a nested Safe that owns this one; undefined while that is still checked */
  isNestedOwner?: boolean
}): QueueTxSignatures => {
  const { details, wallets } = args
  const execution = isMultisigDetailedExecutionInfo(details?.detailedExecutionInfo)
    ? details.detailedExecutionInfo
    : undefined
  const { count, threshold } = getProgress(args.tx, execution)
  const missing = Math.max(0, threshold - count)
  const tone = getGaugeTone(args.status)

  if (!execution) {
    return {
      count,
      threshold,
      tone,
      rows: [],
      loading: args.detailsLoading,
      meta: missing > 0 ? getMissingSummary(missing) : undefined,
    }
  }

  const isYou = (address: string) => wallets.has(address.toLowerCase())
  const unsigned = execution.signers.filter(
    (signer) => !execution.confirmations.some((confirmation) => sameAddress(confirmation.signer.value, signer.value)),
  )

  return {
    count,
    threshold,
    tone,
    rows: getRows({ execution, unsigned, missing, isYou, resolveName: args.resolveName }),
    loading: false,
    meta: missing > 0 ? getMissingSummary(missing, unsigned.length) : undefined,
    note: getNotSignerNote({ ...args, execution, isYou }),
  }
}

/** The names of the owners other than the user who haven't signed yet, for the status hint */
export const getWaitingOn = (signatures: QueueTxSignatures): string[] | undefined =>
  signatures.rows.length === 0
    ? undefined
    : signatures.rows.flatMap((row) =>
        row.status === 'needed' && !row.you ? [row.signer.name ?? shortenAddress(row.signer.address)] : [],
      )
