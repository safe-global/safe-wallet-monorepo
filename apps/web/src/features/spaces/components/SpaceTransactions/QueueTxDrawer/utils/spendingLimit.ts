import type { CustomTransactionInfo, Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxRow, QueueTxValue } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { getResetTimeOptions } from '@/features/spending-limits/public/constants'
import {
  isCustomTxInfo,
  isSetAllowance,
  isSpendingLimitMethod,
  isSupportedSpendingLimitAddress,
} from '@/utils/transaction-guards'
import type { DrawerTxSource, NativeCurrency } from '../types'
import { LOADING, partyValue, text, tokenValue } from './format'

/** A setAllowance or deleteAllowance call on this chain's spending limit module */
export const isSpendingLimitCall = (txInfo: Transaction['txInfo'], chainId: string): txInfo is CustomTransactionInfo =>
  isCustomTxInfo(txInfo) &&
  isSpendingLimitMethod(txInfo.methodName ?? undefined) &&
  isSupportedSpendingLimitAddress(txInfo, chainId)

const getResetLabel = (minutes: string, chainId: string): string => {
  const option = getResetTimeOptions(chainId).find(({ value }) => Number(value) === Number(minutes))
  if (option) {
    return option.label
  }
  return Number(minutes) === 0 ? 'One time' : `Every ${minutes} minutes`
}

const getToken = (source: DrawerTxSource, address: string, native?: NativeCurrency) => {
  if (sameAddress(address, ZERO_ADDRESS)) {
    return native
  }
  return Object.values(source.details?.txData?.tokenInfoIndex ?? {}).find((token) =>
    sameAddress(token.address, address),
  )
}

type Token = ReturnType<typeof getToken>

const getAmountValue = (amount: string, token: Token): QueueTxValue =>
  token ? tokenValue(amount, token) : { kind: 'mono', text: amount }

const getParameters = (source: DrawerTxSource): string[] =>
  (source.details?.txData?.dataDecoded?.parameters ?? []).map(({ value }) => (typeof value === 'string' ? value : ''))

const getAllowanceRows = (amount: string, resetMinutes: string, token: Token, chainId: string): QueueTxRow[] => [
  { id: 'amount', label: token ? 'Amount' : 'Raw amount', value: getAmountValue(amount, token) },
  { label: 'Resets', value: text(getResetLabel(resetMinutes, chainId)) },
]

/** The spending limit a setAllowance sets, or the one a deleteAllowance removes, as the Safe level shows it */
export const getSpendingLimitRows = (
  source: DrawerTxSource,
  txInfo: CustomTransactionInfo,
  native?: NativeCurrency,
): QueueTxRow[] => {
  if (source.detailsLoading) {
    return [{ label: 'Spending limit', value: LOADING }]
  }
  const [beneficiary, tokenAddress, amount, resetMinutes] = getParameters(source)
  if (!beneficiary || !tokenAddress) {
    return []
  }
  const token = getToken(source, tokenAddress, native)
  const beneficiaryRow: QueueTxRow = { label: 'Beneficiary', value: partyValue({ value: beneficiary }) }
  if (!isSetAllowance(txInfo.methodName ?? undefined)) {
    return [
      beneficiaryRow,
      { label: 'Token', value: token ? text(token.symbol) : { kind: 'mono', text: tokenAddress } },
    ]
  }
  return [beneficiaryRow, ...getAllowanceRows(amount, resetMinutes, token, source.chainId)]
}
