import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxRow } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { isLifiSwapTxInfo, isOrderTxInfo } from '@/utils/transaction-guards'
import { toParty } from './format'

type Recipient = { address: string; name?: string | null; isSafe: boolean }

/** Who receives what a swap buys: the order's receiver, or LI.FI's recipient. An unset receiver is the Safe. */
export const getSwapRecipient = (txInfo: Transaction['txInfo'], safeAddress: string): Recipient | undefined => {
  if (isOrderTxInfo(txInfo)) {
    const receiver = !txInfo.receiver || sameAddress(txInfo.receiver, ZERO_ADDRESS) ? txInfo.owner : txInfo.receiver
    return receiver ? { address: receiver, isSafe: sameAddress(receiver, txInfo.owner) } : undefined
  }
  if (isLifiSwapTxInfo(txInfo)) {
    const { value, name } = txInfo.recipient
    return { address: value, name, isSafe: sameAddress(value, safeAddress) }
  }
  return undefined
}

export const getRecipientRows = (txInfo: Transaction['txInfo'], safeAddress: string): QueueTxRow[] => {
  const recipient = getSwapRecipient(txInfo, safeAddress)
  if (!recipient) {
    return []
  }
  return [
    {
      id: 'to',
      label: 'Recipient',
      value: {
        kind: 'party',
        party: toParty({ value: recipient.address, name: recipient.name }),
        tag: recipient.isSafe ? 'This Safe' : undefined,
      },
    },
  ]
}
