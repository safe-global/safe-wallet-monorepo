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
  type BatchTransfer,
  type PolicyConfigurations,
  type SwapOrderStatus,
  type TypeSectionProps,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import type {
  QueueTxParty,
  QueueTxRow,
  QueueTxValue,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { safeFormatUnits } from '@safe-global/utils/utils/formatters'
import { formatAmount } from '@safe-global/utils/utils/formatNumber'
import {
  isAddress,
  isArrayParameter,
  isCustomTxInfo,
  isMultiSendTxInfo,
  isOrderTxInfo,
  isSwapOrderTxInfo,
  isTwapOrderTxInfo,
} from '@/utils/transaction-guards'
import { isList, parseDecodedValue } from '@/components/transactions/TxDetails/TxData/DecodedData/decodedValue'
import { getOrderSurplus, isOrderPartiallyFilled } from '@/features/swap/public/utils'
import { getRequestedRoot } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { toMetaTransactionData } from '@/features/policy-guard/public/services/transactionCalls'
import { getActionCount, getOrderLabel } from '../../utils'
import type { DrawerTxSource, NativeCurrency } from '../types'
import type { GetPolicyConfigurations } from '../hooks/usePolicyConfigurations'
import { hasOwnSection } from './summary'
import {
  formatNativeValue,
  formatTokenAmount,
  isZeroValue,
  LOADING,
  nativeValue,
  text,
  toParty,
  UNAVAILABLE,
} from './format'

/** A multiSend's calls, from the decoded call data; undefined when the gateway couldn't decode it */
export const getMultiSendCalls = (txData?: TransactionData | null): MultiSend[] | undefined => {
  const decoded = txData?.dataDecoded?.parameters?.[0]?.valueDecoded
  return Array.isArray(decoded) ? decoded : undefined
}

const formatParameter = (value: DataDecodedParameter['value']): string =>
  Array.isArray(value) ? `[${value.join(', ')}]` : value

type AddressInfoIndex = TransactionData['addressInfoIndex']

const toAddressParty = (address: string, addressInfoIndex?: AddressInfoIndex): QueueTxParty =>
  toParty(addressInfoIndex?.[address] ?? { value: address })

const isAddressList = (value: unknown): value is string[] =>
  isList(value) && value.length > 0 && value.every((item) => typeof item === 'string')

const toParameterValue = (parameter: DataDecodedParameter, addressInfoIndex?: AddressInfoIndex): QueueTxValue => {
  const { type, value } = parameter
  if (!isAddress(type)) {
    return { kind: 'mono', text: formatParameter(value) }
  }
  if (!isArrayParameter(type) && typeof value === 'string') {
    return { kind: 'party', party: toAddressParty(value, addressInfoIndex) }
  }
  // Some dApps send arrays as strings; a nested list stays text
  const list = parseDecodedValue(value)
  if (isArrayParameter(type) && isAddressList(list)) {
    return { kind: 'parties', parties: list.map((address) => toAddressParty(address, addressInfoIndex)) }
  }
  return { kind: 'mono', text: formatParameter(value) }
}

/** The decoded arguments of a call, one row each */
const toParameterRows = (
  parameters?: DataDecodedParameter[] | null,
  addressInfoIndex?: AddressInfoIndex,
): QueueTxRow[] =>
  (parameters ?? []).map((parameter, index) => ({
    id: `parameter-${index}`,
    label: parameter.name || parameter.type,
    value: toParameterValue(parameter, addressInfoIndex),
  }))

const isNativeCall = (call: MultiSend): boolean => !call.data || call.data === '0x'

const getCallMethod = (call: MultiSend): string =>
  call.dataDecoded?.method ?? (isNativeCall(call) ? 'Native transfer' : 'Unknown method')

const getNativeTransfer = (
  call: MultiSend,
  txData: TransactionData,
  native?: NativeCurrency,
): BatchTransfer | undefined => {
  const amount = formatNativeValue(call.value, native)
  if (!amount || !native) {
    return undefined
  }
  return {
    amount,
    symbol: native.symbol,
    logoUri: native.logoUri ?? undefined,
    recipient: toAddressParty(call.to, txData.addressInfoIndex),
  }
}

const stringArgument = (parameter: DataDecodedParameter | undefined, type: string): string | undefined =>
  parameter?.type === type && typeof parameter.value === 'string' ? parameter.value : undefined

/** The recipient and raw amount of a decoded ERC-20 transfer(address,uint256) */
const getTransferArguments = (call: MultiSend): { recipient: string; value: string } | undefined => {
  if (call.dataDecoded?.method !== 'transfer') {
    return undefined
  }
  const [first, second] = call.dataDecoded.parameters ?? []
  const recipient = stringArgument(first, 'address')
  const value = stringArgument(second, 'uint256')
  return recipient && value ? { recipient, value } : undefined
}

const getTokenTransfer = (call: MultiSend, txData: TransactionData): BatchTransfer | undefined => {
  const args = getTransferArguments(call)
  const token = txData.tokenInfoIndex?.[call.to]
  if (!args || token?.type !== 'ERC20') {
    return undefined
  }
  return {
    amount: formatTokenAmount(args.value, token),
    symbol: token.symbol,
    logoUri: token.logoUri ?? undefined,
    recipient: toAddressParty(args.recipient, txData.addressInfoIndex),
  }
}

/** What a call sends and to whom: a native transfer with a value, or an ERC-20 transfer of a token the gateway knows */
const getCallTransfer = (
  call: MultiSend,
  txData: TransactionData,
  native?: NativeCurrency,
): BatchTransfer | undefined => {
  // A delegate call runs the target's code in the Safe's own context, so it is never a plain transfer
  if (call.operation !== Operation.CALL) {
    return undefined
  }
  return isNativeCall(call) ? getNativeTransfer(call, txData, native) : getTokenTransfer(call, txData)
}

/** The configurations of a policy guard call, in place of the argument they decode from; a request keeps its root */
const withPolicyConfigurations = (
  call: Parameters<GetPolicyConfigurations>[0],
  parameters: QueueTxRow[],
  getPolicyConfigurations?: GetPolicyConfigurations,
): { parameters: QueueTxRow[]; policyConfigurations?: PolicyConfigurations } => {
  const policyConfigurations = getPolicyConfigurations?.(call)
  return {
    parameters: policyConfigurations?.state === 'ready' && !getRequestedRoot(call) ? [] : parameters,
    policyConfigurations,
  }
}

const toBatchActions = (
  calls: MultiSend[],
  txData: TransactionData,
  native?: NativeCurrency,
  getPolicyConfigurations?: GetPolicyConfigurations,
): BatchAction[] =>
  calls.map((call, index) => ({
    id: String(index),
    method: getCallMethod(call),
    call: call.dataDecoded?.method,
    to: toAddressParty(call.to, txData.addressInfoIndex),
    value: isZeroValue(call.value) ? undefined : nativeValue(call.value, native),
    transfer: getCallTransfer(call, txData, native),
    ...withPolicyConfigurations(
      { to: call.to, data: call.data ?? '0x', operation: call.operation },
      toParameterRows(call.dataDecoded?.parameters, txData.addressInfoIndex),
      getPolicyConfigurations,
    ),
  }))

const getBatchActions = (
  source: DrawerTxSource,
  native: NativeCurrency | undefined,
  failed: boolean,
  getPolicyConfigurations?: GetPolicyConfigurations,
): BatchActions => {
  if (source.detailsLoading) {
    return { state: 'loading' }
  }
  const txData = source.details?.txData
  if (!txData) {
    return failed ? { state: 'error' } : { state: 'ready', items: [] }
  }
  const calls = getMultiSendCalls(txData)
  return { state: 'ready', items: calls ? toBatchActions(calls, txData, native, getPolicyConfigurations) : [] }
}

const getOperationRow = (txData?: TransactionData | null): QueueTxRow[] => {
  if (txData?.operation !== Operation.DELEGATE) {
    return []
  }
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
  if (!sell || !buy || !Number.isFinite(sell) || !Number.isFinite(buy)) {
    return undefined
  }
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

export const getOrderStatus = (info: OrderTransactionInfo, expired: boolean): SwapOrderStatus =>
  expired || info.status === 'expired' ? { label: 'Expired', tone: 'warning' } : { label: getOrderStatusLabel(info) }

export const formatOrderSurplus = (info: OrderTransactionInfo): string | undefined => {
  let surplus: ReturnType<typeof getOrderSurplus>
  try {
    surplus = getOrderSurplus(info)
  } catch {
    return undefined
  }
  if (!surplus || !Number.isFinite(surplus.amount)) {
    return undefined
  }
  return `${formatAmount(surplus.amount)} ${surplus.token.symbol}`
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
  const surplus = formatOrderSurplus(info)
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
  {
    native,
    expired,
    detailsError,
    getPolicyConfigurations,
  }: {
    native?: NativeCurrency
    expired: boolean
    detailsError: boolean
    getPolicyConfigurations?: GetPolicyConfigurations
  },
): TypeSectionProps => {
  const { txInfo } = source.tx
  if (!hasOwnSection(source.tx)) {
    return { kind: TypeSectionKind.NONE }
  }
  if (isOrderTxInfo(txInfo)) {
    const status = getOrderStatus(txInfo, expired)
    return { kind: TypeSectionKind.SWAP_ORDER, status, rows: getSwapRows(txInfo, status) }
  }
  if (isMultiSendTxInfo(txInfo)) {
    return getBatchSection(source, txInfo, native, detailsError, getPolicyConfigurations)
  }
  if (!isCustomTxInfo(txInfo)) {
    return { kind: TypeSectionKind.NONE }
  }
  return getContractCallSection(source, txInfo, native, getPolicyConfigurations)
}

const getBatchSection = (
  source: DrawerTxSource,
  txInfo: MultiSendTransactionInfo,
  native: NativeCurrency | undefined,
  detailsError: boolean,
  getPolicyConfigurations?: GetPolicyConfigurations,
): TypeSectionProps => ({
  kind: TypeSectionKind.BATCH,
  summary: getActionCount(txInfo.actionCount),
  rows: [
    ...getOperationRow(source.details?.txData),
    { label: 'Call', value: { kind: 'code', method: 'multiSend', target: toParty(txInfo.to) } },
    { label: 'Total value', value: nativeValue(txInfo.value, native) },
  ],
  actions: getBatchActions(source, native, detailsError, getPolicyConfigurations),
})

/** The decoded arguments of the transaction's one call, and its configurations when it configures a policy guard */
const getCallArguments = (
  txData: TransactionData | null | undefined,
  getPolicyConfigurations?: GetPolicyConfigurations,
): ReturnType<typeof withPolicyConfigurations> => {
  const parameters = toParameterRows(txData?.dataDecoded?.parameters, txData?.addressInfoIndex)
  return txData
    ? withPolicyConfigurations(toMetaTransactionData(txData), parameters, getPolicyConfigurations)
    : { parameters }
}

const getContractCallSection = (
  source: DrawerTxSource,
  txInfo: CustomTransactionInfo,
  native?: NativeCurrency,
  getPolicyConfigurations?: GetPolicyConfigurations,
): TypeSectionProps => {
  const txData = source.details?.txData
  const { parameters, policyConfigurations } = getCallArguments(txData, getPolicyConfigurations)
  return {
    kind: TypeSectionKind.CONTRACT_CALL,
    rows: [
      ...getOperationRow(txData),
      { label: 'Method', value: { kind: 'code', method: txInfo.methodName ?? 'Unknown method' } },
      ...(isZeroValue(txInfo.value) ? [] : [{ label: 'Value', value: nativeValue(txInfo.value, native) }]),
      ...(source.detailsLoading ? [{ label: 'Arguments', value: LOADING }] : parameters),
    ],
    policyConfigurations,
  }
}
