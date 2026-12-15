import type {
  CustomTransactionInfo,
  DataDecodedParameter,
  MultiSend,
  MultiSendTransactionInfo,
  TransactionData,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Operation, type OrderTransactionInfo } from '@safe-global/store/gateway/types'
import {
  TypeSectionKind,
  type BatchAction,
  type BatchActions,
  type SwapOrderStatus,
  type TypeSectionProps,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import type { QueueTxRow } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { safeFormatUnits } from '@safe-global/utils/utils/formatters'
import { formatAmount } from '@safe-global/utils/utils/formatNumber'
import {
  isCustomTxInfo,
  isMultiSendTxInfo,
  isOrderTxInfo,
  isSwapOrderTxInfo,
  isTwapOrderTxInfo,
} from '@/utils/transaction-guards'
import {
  getPartiallyFilledSurplus,
  getSurplusPrice,
  isOrderPartiallyFilled,
  OrderKind,
} from '@/features/swap/public/utils'
import { getActionCount, getOrderLabel } from '../../utils'
import type { DrawerTxSource, NativeCurrency } from '../types'
import { hasOwnSection } from './summary'
import { formatTokenAmount, LOADING, nativeValue, text, UNAVAILABLE } from './format'

/** A multiSend's calls, from the decoded call data; undefined when the gateway couldn't decode it */
export const getMultiSendCalls = (txData?: TransactionData | null): MultiSend[] | undefined => {
  const decoded = txData?.dataDecoded?.parameters?.[0]?.valueDecoded
  return Array.isArray(decoded) ? decoded : undefined
}

const formatParameter = (value: DataDecodedParameter['value']): string =>
  Array.isArray(value) ? `[${value.join(', ')}]` : value

/** The decoded arguments of a call, one row each */
const toParameterRows = (parameters?: DataDecodedParameter[] | null): QueueTxRow[] =>
  (parameters ?? []).map((parameter, index) => ({
    id: `parameter-${index}`,
    label: parameter.name || parameter.type,
    value: { kind: 'mono', text: formatParameter(parameter.value) },
  }))

const getCallMethod = (call: MultiSend): string => {
  const isTransfer = !call.data || call.data === '0x'
  return call.dataDecoded?.method ?? (isTransfer ? 'Native transfer' : 'Unknown method')
}

const getCallTarget = (call: MultiSend, txData: TransactionData): BatchAction['to'] => {
  const known = txData.addressInfoIndex?.[call.to]
  return { address: call.to, name: known?.name ?? undefined, logoUri: known?.logoUri ?? undefined }
}

const toBatchActions = (calls: MultiSend[], txData: TransactionData, native?: NativeCurrency): BatchAction[] =>
  calls.map((call, index) => ({
    id: String(index),
    method: getCallMethod(call),
    to: getCallTarget(call, txData),
    value: nativeValue(call.value, native),
    parameters: toParameterRows(call.dataDecoded?.parameters),
  }))

const getBatchActions = (source: DrawerTxSource, native: NativeCurrency | undefined, failed: boolean): BatchActions => {
  if (source.detailsLoading) return { state: 'loading' }
  const txData = source.details?.txData
  if (!txData) return failed ? { state: 'error' } : { state: 'ready', items: [] }
  const calls = getMultiSendCalls(txData)
  return { state: 'ready', items: calls ? toBatchActions(calls, txData, native) : [] }
}

const getOperationRow = (txData?: TransactionData | null): QueueTxRow[] => {
  if (txData?.operation !== Operation.DELEGATE) return []
  return [
    {
      label: 'Operation',
      value: txData.trustedDelegateCallTarget
        ? { kind: 'badge', text: 'Delegate call', variant: 'outline' }
        : { kind: 'badge', text: 'Unexpected delegate call', variant: 'warning' },
    },
  ]
}

/** "1 WETH = 3,120.5 USDC", from the order's amounts; undefined when an amount is zero */
export const getOrderPrice = (info: OrderTransactionInfo): string | undefined => {
  const sell = Number(safeFormatUnits(info.sellAmount, info.sellToken.decimals))
  const buy = Number(safeFormatUnits(info.buyAmount, info.buyToken.decimals))
  if (!sell || !buy || !Number.isFinite(sell) || !Number.isFinite(buy)) return undefined
  return `1 ${info.sellToken.symbol} = ${formatAmount(buy / sell)} ${info.buyToken.symbol}`
}

const ORDER_STATUSES: Record<OrderTransactionInfo['status'], string> = {
  presignaturePending: 'Open',
  open: 'Open',
  fulfilled: 'Filled',
  cancelled: 'Cancelled',
  expired: 'Expired',
  unknown: 'Unknown',
}

/** Whether the order has filled some but not all of it, as the swap feature says; false for amounts it can't read */
const isPartlyFilled = (info: OrderTransactionInfo): boolean => {
  try {
    return isOrderPartiallyFilled(info)
  } catch {
    return false
  }
}

const getOrderStatusLabel = (info: OrderTransactionInfo): string =>
  info.status === 'open' && isPartlyFilled(info)
    ? 'Partly filled'
    : (ORDER_STATUSES[info.status] ?? ORDER_STATUSES.unknown)

/** The order's status, warning toned when it expired whatever the gateway says, partly filled as its Filled row shows */
export const getOrderStatus = (info: OrderTransactionInfo, expired: boolean): SwapOrderStatus =>
  expired ? { label: 'Expired', tone: 'warning' } : { label: getOrderStatusLabel(info) }

/**
 * "12.5 USDC" the order got beyond its limit price, as the swap order details work it out: in the buy token for a
 * sell order, in the sell token for a buy order. Undefined until the order has filled some, as there is no surplus yet.
 */
export const getOrderSurplus = (info: OrderTransactionInfo): string | undefined => {
  if (info.kind !== OrderKind.SELL && info.kind !== OrderKind.BUY) return undefined
  const surplus = computeSurplus(info)
  if (surplus === undefined || !Number.isFinite(surplus)) return undefined
  const token = info.kind === OrderKind.SELL ? info.buyToken : info.sellToken
  return `${formatAmount(surplus)} ${token.symbol}`
}

/** The swap feature's surplus, the partly filled one for a partly filled order; undefined before any fill */
const computeSurplus = (info: OrderTransactionInfo): number | undefined => {
  const partlyFilled = isPartlyFilled(info)
  if (info.status !== 'fulfilled' && !partlyFilled) return undefined
  try {
    return partlyFilled ? getPartiallyFilledSurplus(info) : getSurplusPrice(info)
  } catch {
    return undefined
  }
}

/** What the order has filled, from the gateway's executed amounts; unavailable where it leaves them out */
const getFillRows = (info: OrderTransactionInfo): QueueTxRow[] => {
  const { executedSellAmount, executedBuyAmount, executedFee } = info
  const filled =
    executedSellAmount != null && executedBuyAmount != null
      ? text(
          `${formatTokenAmount(executedSellAmount, info.sellToken)} → ${formatTokenAmount(executedBuyAmount, info.buyToken)}`,
        )
      : UNAVAILABLE
  const surplus = getOrderSurplus(info)
  return [
    { label: 'Filled', value: filled },
    ...(surplus ? [{ label: 'Surplus', value: text(surplus) }] : []),
    {
      label: 'Total fees',
      value: executedFee != null ? text(formatTokenAmount(executedFee, info.executedFeeToken)) : UNAVAILABLE,
    },
  ]
}

const getSwapRows = (info: OrderTransactionInfo, status: SwapOrderStatus): QueueTxRow[] => {
  const price = getOrderPrice(info)
  const isMarket = isSwapOrderTxInfo(info) && info.orderClass === 'market'
  return [
    { label: 'Order', value: text(getOrderLabel(info)) },
    ...(price ? [{ label: isMarket ? 'Price' : 'Limit price', value: text(price) }] : []),
    { label: 'Expiry', value: text(formatDateTime(info.validUntil * 1000)) },
    { label: 'Status', value: text(status.label, status.tone) },
    ...(isTwapOrderTxInfo(info) ? [{ label: 'Parts', value: text(info.numberOfParts) }] : []),
    { label: 'Via', value: text('CoW Protocol') },
    ...getFillRows(info),
    ...(isSwapOrderTxInfo(info) ? [{ label: 'Order ID', value: { kind: 'mono' as const, text: info.uid } }] : []),
  ]
}

/** The section after Security: Batch, Swap order or Contract call, or none for the types that fit in Summary */
export const getTypeSection = (
  source: DrawerTxSource,
  { native, expired, detailsError }: { native?: NativeCurrency; expired: boolean; detailsError: boolean },
): TypeSectionProps => {
  const { txInfo } = source.tx
  if (!hasOwnSection(source.tx)) return { kind: TypeSectionKind.NONE }
  if (isOrderTxInfo(txInfo)) {
    const status = getOrderStatus(txInfo, expired)
    return { kind: TypeSectionKind.SWAP_ORDER, status, rows: getSwapRows(txInfo, status) }
  }
  if (isMultiSendTxInfo(txInfo)) return getBatchSection(source, txInfo, native, detailsError)
  if (!isCustomTxInfo(txInfo)) return { kind: TypeSectionKind.NONE }
  return getContractCallSection(source, txInfo, native)
}

const getBatchSection = (
  source: DrawerTxSource,
  txInfo: MultiSendTransactionInfo,
  native: NativeCurrency | undefined,
  detailsError: boolean,
): TypeSectionProps => ({
  kind: TypeSectionKind.BATCH,
  summary: getActionCount(txInfo.actionCount),
  rows: [
    ...getOperationRow(source.details?.txData),
    { label: 'Call', value: { kind: 'code', method: 'multiSend', target: txInfo.to.name ?? undefined } },
    { label: 'Total value', value: nativeValue(txInfo.value, native) },
  ],
  actions: getBatchActions(source, native, detailsError),
})

const getContractCallSection = (
  source: DrawerTxSource,
  txInfo: CustomTransactionInfo,
  native?: NativeCurrency,
): TypeSectionProps => ({
  kind: TypeSectionKind.CONTRACT_CALL,
  rows: [
    ...getOperationRow(source.details?.txData),
    { label: 'Method', value: { kind: 'code', method: txInfo.methodName ?? 'Unknown method' } },
    { label: 'Value', value: nativeValue(txInfo.value, native) },
    // The gateway says nothing that tells a verified contract apart; a name can be anyone's
    { label: 'Contract verification', value: UNAVAILABLE },
    ...(source.detailsLoading
      ? [{ label: 'Arguments', value: LOADING }]
      : toParameterRows(source.details?.txData?.dataDecoded?.parameters)),
  ],
})
