import type { SpaceTransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { SpaceQueueSection } from '../../../hooks/useSpaceQueue'
import type { ConflictOption, QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import {
  getNextNonce,
  getNextStatus,
  getNonce,
  getQueueStatus,
  getRejectedNonces,
  getSafeKey,
  getSectionRows,
  getSignedOtherOptions,
  type SignerWallets,
} from '../utils'
import { getChainKey, getGroupId, type QueueGroup, type QueueGroupKind, type QueueUnit } from './queueGroups'

/** One table row of the queue, in display order */
export type QueueListItem =
  | {
      kind: 'safe'
      key: string
      section: SpaceQueueSection
      collapsed: boolean
      /** The chains whose transactions are folded away inside the band */
      collapsedChainIds: string[]
      summary: string
    }
  | {
      kind: 'group'
      key: string
      id: string
      group: Exclude<QueueGroupKind, 'all'>
      chainId?: string
      /** Transactions in the group */
      count: number
      collapsed: boolean
    }
  | {
      kind: 'chain'
      key: string
      scopeKey: string
      safeAddress: string
      chainId: string
      nextNonce?: number
      collapsed: boolean
    }
  | {
      kind: 'conflict'
      key: string
      scopeKey: string
      safeAddress: string
      chainId: string
      nonce?: number
      size: number
      /** Where the group's first option stands, for the nonce tooltip */
      status?: QueueStatus
      nextNonce?: number
    }
  | {
      kind: 'transaction'
      key: string
      scopeKey: string
      safeAddress: string
      chainId: string
      item: SpaceTransactionQueuedItem
      status: QueueStatus
      nextNonce?: number
      /** Where the Safe's next nonce stands for the user: what a blocked row waits on */
      nextStatus?: QueueStatus
      conflict?: ConflictOption
      canReject: boolean
      /** The user signed another option at this nonce */
      signedOther?: boolean
    }

const SUMMARY_LABELS: Record<QueueStatus, string> = {
  execute: 'to execute',
  sign: 'to sign',
  waiting: 'waiting on others',
  blocked: 'blocked',
}
const SUMMARY_ORDER: QueueStatus[] = ['execute', 'sign', 'waiting', 'blocked']

const getSummary = (statuses: QueueStatus[]): string =>
  SUMMARY_ORDER.flatMap((status) => {
    const count = statuses.filter((other) => other === status).length
    return count ? [`${count} ${SUMMARY_LABELS[status]}`] : []
  }).join(' · ')

/** The queue as the virtualized table's rows, in order; collapsed Safes and chains leave their rows out. */
export const buildQueueList = (args: {
  sections: SpaceQueueSection[]
  collapsedSafes: ReadonlySet<string>
  collapsedChains: ReadonlySet<string>
  signers: SignerWallets
}): QueueListItem[] =>
  args.sections.flatMap((section) => {
    const safeKey = getSafeKey(section.safeAddress)
    const safeCollapsed = args.collapsedSafes.has(safeKey)
    const chains = section.chains.map(({ chainId, items }) => {
      const rows = getSectionRows(items)
      const statuses = rows.map((row) =>
        row.kind === 'transaction' ? getQueueStatus(row.item.transaction, row.isNext, args.signers) : undefined,
      )
      return {
        chainId,
        rows,
        signedOther: getSignedOtherOptions(rows, args.signers),
        nextNonce: getNextNonce(rows),
        nextStatus: getNextStatus(rows, statuses),
        rejectedNonces: getRejectedNonces(rows),
        statuses,
      }
    })

    const band: QueueListItem = {
      kind: 'safe',
      key: `safe-${safeKey}`,
      section,
      collapsed: safeCollapsed,
      collapsedChainIds: section.chains
        .map(({ chainId }) => chainId)
        .filter((chainId) => args.collapsedChains.has(getChainKey(section.safeAddress, chainId))),
      summary: getSummary(chains.flatMap((chain) => chain.statuses.filter((status) => status !== undefined))),
    }
    if (safeCollapsed) {
      return [band]
    }

    return [
      band,
      ...chains.flatMap(({ chainId, rows, nextNonce, nextStatus, rejectedNonces, statuses, signedOther }) => {
        const scopeKey = getChainKey(section.safeAddress, chainId)
        const chainCollapsed = args.collapsedChains.has(scopeKey)
        const header: QueueListItem = {
          kind: 'chain',
          key: `chain-${scopeKey}`,
          scopeKey,
          safeAddress: section.safeAddress,
          chainId,
          nextNonce,
          collapsed: chainCollapsed,
        }
        if (chainCollapsed) {
          return [header]
        }

        return [
          header,
          ...rows.map<QueueListItem>((row, index) =>
            row.kind === 'conflict'
              ? {
                  kind: 'conflict',
                  key: `conflict-${scopeKey}-${row.nonce}-${index}`,
                  scopeKey,
                  safeAddress: section.safeAddress,
                  chainId,
                  nonce: row.nonce,
                  size: row.size,
                  status: statuses[index + 1],
                  nextNonce,
                }
              : {
                  kind: 'transaction',
                  key: `tx-${row.item.transaction.id}`,
                  scopeKey,
                  safeAddress: section.safeAddress,
                  chainId,
                  item: row.item,
                  status: statuses[index] ?? 'waiting',
                  nextNonce,
                  nextStatus,
                  conflict: row.conflict,
                  canReject: !rejectedNonces.has(getNonce(row.item.transaction) ?? -1),
                  signedOther: signedOther.has(row.item.transaction.id),
                },
          ),
        ]
      }),
    ]
  })

const toUnitRows = (unit: QueueUnit): QueueListItem[] => {
  const { scopeKey, safeAddress, chainId, nextNonce, nextStatus, conflict } = unit
  const header: QueueListItem[] = conflict
    ? [
        {
          kind: 'conflict',
          key: unit.key,
          scopeKey,
          safeAddress,
          chainId,
          nonce: conflict.nonce,
          size: conflict.size,
          status: unit.transactions[0]?.status,
          nextNonce,
        },
      ]
    : []
  return [
    ...header,
    ...unit.transactions.map<QueueListItem>(({ item, status, conflict: option, canReject, signedOther }) => ({
      kind: 'transaction',
      key: `tx-${item.transaction.id}`,
      scopeKey,
      safeAddress,
      chainId,
      item,
      status,
      nextNonce,
      nextStatus,
      conflict: option,
      canReject,
      signedOther,
    })),
  ]
}

/** A grouping flattened into the rows the table renders: a band per group, then its rows. The Status list has no band. */
export const buildGroupedQueueList = (args: {
  groups: QueueGroup[]
  collapsedGroups: ReadonlySet<string>
}): QueueListItem[] =>
  args.groups.flatMap((group) => {
    const rows = group.units.flatMap(toUnitRows)
    if (group.kind === 'all') {
      return rows
    }
    const id = getGroupId(group)
    const collapsed = args.collapsedGroups.has(id)
    const band: QueueListItem = {
      kind: 'group',
      key: `group-${id}`,
      id,
      group: group.kind,
      chainId: group.chainId,
      count: group.units.reduce((count, unit) => count + unit.transactions.length, 0),
      collapsed,
    }
    return collapsed ? [band] : [band, ...rows]
  })
