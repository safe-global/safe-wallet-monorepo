import type { TransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import {
  getBulkGroupTxHash,
  getTxHash,
  isConflictHeaderListItem,
  isLabelListItem,
  isMultisigExecutionInfo,
  isTransactionListItem,
} from '@/src/utils/transaction-guards'
import { groupBulkTxs } from '@/src/utils/transactions'
import { type PendingTransactionItems, TransactionListItemType } from '@safe-global/store/gateway/types'
import { View } from 'tamagui'
import { TxGroupedCard } from '@/src/components/transactions-list/Card/TxGroupedCard'
import { TxConflictingCard } from '@/src/components/transactions-list/Card/TxConflictingCard'
import { SafeListItem } from '@/src/components/SafeListItem'
import { TxInfo } from '@/src/components/TxInfo'
import { useCallback } from 'react'
import type { GroupedPendingTxsWithTitle } from './components/PendingTxList/PendingTxList.container'
import type { TxCardPress } from '@/src/components/TxInfo/types'
import { useRouter } from 'expo-router'

type GroupedTxs = (PendingTransactionItems | TransactionQueuedItem[])[]

export const groupTxs = (list: PendingTransactionItems[]) => {
  const groupedByConflicts = groupConflictingTxs(list)
  return groupBulkTxs(groupedByConflicts)
}

export const groupPendingTxs = (list: PendingTransactionItems[]) => {
  const transactions = groupTxs(list)

  if (transactions.length === 0) {
    return {
      pointer: -1,
      amount: 0,
      sections: [],
    }
  }

  const sections = ['Next', 'Queued']

  const txSections: {
    pointer: number
    amount: number
    sections: GroupedPendingTxsWithTitle[]
  } = {
    pointer: -1,
    amount: 0,
    sections: [
      { title: 'Next', data: [] },
      { title: 'In queue', data: [] },
    ],
  }

  const result = transactions.reduce((acc, item) => {
    if ('type' in item && isLabelListItem(item)) {
      acc.pointer = sections.indexOf(item.label)
    } else if (
      acc.sections[acc.pointer] &&
      (Array.isArray(item) || item.type === TransactionListItemType.TRANSACTION)
    ) {
      acc.amount += Array.isArray(item) ? item.length : 1

      acc.sections[acc.pointer].data.push(item as TransactionQueuedItem)
    }

    return acc
  }, txSections)

  // Filter out sections that have no data
  return {
    ...result,
    sections: result.sections.filter((section) => section.data.length > 0),
  }
}

export const groupConflictingTxs = (list: PendingTransactionItems[]): GroupedTxs =>
  list
    .reduce<GroupedTxs>((resultItems, item) => {
      if (isConflictHeaderListItem(item)) {
        return [...resultItems, []]
      }

      const prevItem = resultItems[resultItems.length - 1]
      if (Array.isArray(prevItem) && isTransactionListItem(item) && item.conflictType !== 'None') {
        const updatedPrevItem = [...prevItem, item]
        return [...resultItems.slice(0, -1), updatedPrevItem]
      }

      return [...resultItems, item]
    }, [])
    .map((item) => {
      return Array.isArray(item)
        ? item.sort((a, b) => {
            return b.transaction.timestamp - a.transaction.timestamp
          })
        : item
    })

export const renderItem = ({
  item,
  index,
}: {
  item: PendingTransactionItems | TransactionQueuedItem[]
  index: number
}) => {
  const router = useRouter()

  const onPress = useCallback(
    async (transaction?: TxCardPress) => {
      if (transaction) {
        router.push({
          pathname: '/confirm-transaction',
          params: {
            txId: transaction.tx.id,
          },
        })
      } else {
        router.push({
          pathname: '/conflict-transaction-sheet',
        })
      }
    },
    [router],
  )

  if (Array.isArray(item)) {
    // Handle bulk transactions
    return (
      <View marginTop={index && '$4'}>
        {getBulkGroupTxHash(item) ? (
          <TxGroupedCard transactions={item} inQueue />
        ) : (
          <TxConflictingCard inQueue transactions={item} onPress={onPress} />
        )}
      </View>
    )
  }

  if (isLabelListItem(item)) {
    return (
      <View marginTop={index && '$4'}>
        <SafeListItem.Header title={item.label} />
      </View>
    )
  }

  if (isTransactionListItem(item)) {
    return (
      <View marginTop={index && '$4'}>
        <TxInfo onPress={onPress} inQueue tx={item.transaction} />
      </View>
    )
  }

  return null
}

export const keyExtractor = (
  item: PendingTransactionItems | TransactionQueuedItem[],
  index: number,
  section?: { title: string },
) => {
  const sectionPrefix = section?.title ? `${section.title}_` : ''

  if (Array.isArray(item)) {
    const txGroupHash = getBulkGroupTxHash(item)
    if (txGroupHash) {
      return sectionPrefix + txGroupHash + index
    }

    if (isTransactionListItem(item[0]) && isMultisigExecutionInfo(item[0].transaction.executionInfo)) {
      return sectionPrefix + getTxHash(item[0]) + item[0].transaction.executionInfo.confirmationsSubmitted + index
    }

    if (isTransactionListItem(item[0])) {
      return sectionPrefix + getTxHash(item[0]) + index
    }

    return sectionPrefix + String(index)
  }

  if (isTransactionListItem(item) && isMultisigExecutionInfo(item.transaction.executionInfo)) {
    return sectionPrefix + item.transaction.id + item.transaction.executionInfo.confirmationsSubmitted + index
  }

  if (isTransactionListItem(item)) {
    return sectionPrefix + item.transaction.id + index
  }

  return sectionPrefix + String(item) + index
}
