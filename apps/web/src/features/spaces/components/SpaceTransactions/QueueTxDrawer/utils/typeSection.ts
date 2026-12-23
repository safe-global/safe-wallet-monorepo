import type {
  BridgeAndSwapTransactionInfo,
  CustomTransactionInfo,
  DataDecodedParameter,
  MultiSend,
  MultiSendTransactionInfo,
  SwapTransactionInfo,
  TransactionData,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Operation, type OrderTransactionInfo } from '@safe-global/store/gateway/types'
import {
  TypeSectionKind,
  type BatchAction,
  type BatchActions,
  type BatchApproval,
  type BatchTransfer,
  type SwapOrderStatus,
  type TypeSectionProps,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import type {
  QueueTxParty,
  QueueTxRow,
  QueueTxValue,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { formatDateTime, formatTimeInWords, getPeriod } from '@safe-global/utils/utils/date'
import { formatAmount } from '@safe-global/utils/utils/formatNumber'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { isUnlimitedApproval } from '@safe-global/utils/components/tx/ApprovalEditor/utils/approvals'
import {
  isAddress,
  isArrayParameter,
  isBridgeOrderTxInfo,
  isCustomTxInfo,
  isLifiSwapTxInfo,
  isMultiSendTxInfo,
  isOrderTxInfo,
  isSwapOrderTxInfo,
  isTwapOrderTxInfo,
} from '@/utils/transaction-guards'
import { isList, parseDecodedValue } from '@/components/transactions/TxDetails/TxData/DecodedData/decodedValue'
import {
  getExecutionPrice,
  getFilledAmount,
  getFilledPercentage,
  getLimitPrice,
  getOrderSurplus,
  isOrderPartiallyFilled,
} from '@/features/swap/public/utils'
import { getActionCount, getOrderLabel, isMarketOrder } from '../../utils'
import type { DrawerTxSource, NativeCurrency } from '../types'
import { isTrustedDelegateTarget } from './delegate'
import { getLifiRows } from './lifi'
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

type ParameterContext = { addressInfoIndex?: AddressInfoIndex; safeAddress: string }

const toParameterValue = (
  parameter: DataDecodedParameter,
  { addressInfoIndex, safeAddress }: ParameterContext,
): QueueTxValue => {
  const { type, value } = parameter
  if (!isAddress(type)) {
    return { kind: 'mono', text: formatParameter(value) }
  }
  if (!isArrayParameter(type) && typeof value === 'string') {
    const tag = sameAddress(value, safeAddress) ? 'This Safe' : undefined
    return { kind: 'party', party: toAddressParty(value, addressInfoIndex), ...(tag && { tag }) }
  }
  // Some dApps send arrays as strings; a nested list stays text
  const list = parseDecodedValue(value)
  if (isArrayParameter(type) && isAddressList(list)) {
    return { kind: 'parties', parties: list.map((address) => toAddressParty(address, addressInfoIndex)) }
  }
  return { kind: 'mono', text: formatParameter(value) }
}

/** The decoded arguments of a call, one row each, named and typed like the Safe level */
const toParameterRows = (
  parameters: DataDecodedParameter[] | null | undefined,
  context: ParameterContext,
): QueueTxRow[] =>
  (parameters ?? []).map((parameter, index) => ({
    id: `parameter-${index}`,
    label: parameter.name || parameter.type,
    ...(parameter.name && { hint: parameter.type }),
    value: toParameterValue(parameter, context),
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

/** The spender and raw amount of a decoded ERC-20 approve(address,uint256) */
const getApproveArguments = (call: MultiSend): { spender: string; value: string } | undefined => {
  if (call.dataDecoded?.method !== 'approve') {
    return undefined
  }
  const [first, second] = call.dataDecoded.parameters ?? []
  const spender = stringArgument(first, 'address')
  const value = stringArgument(second, 'uint256')
  return spender && value ? { spender, value } : undefined
}

const getCallApproval = (call: MultiSend, txData: TransactionData): BatchApproval | undefined => {
  const args = getApproveArguments(call)
  const token = txData.tokenInfoIndex?.[call.to]
  if (call.operation !== Operation.CALL || !args || token?.type !== 'ERC20') {
    return undefined
  }
  return {
    amount: isUnlimitedApproval(BigInt(args.value))
      ? `Unlimited ${token.symbol}`
      : formatTokenAmount(args.value, token),
    logoUri: token.logoUri ?? undefined,
    spender: toAddressParty(args.spender, txData.addressInfoIndex),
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

const toBatchActions = (
  calls: MultiSend[],
  txData: TransactionData,
  { chainId, safeAddress }: Pick<DrawerTxSource, 'chainId' | 'safeAddress'>,
  native?: NativeCurrency,
): BatchAction[] =>
  calls.map((call, index) => ({
    id: String(index),
    method: getCallMethod(call),
    call: call.dataDecoded?.method,
    to: toAddressParty(call.to, txData.addressInfoIndex),
    value: isZeroValue(call.value) ? undefined : nativeValue(call.value, native),
    parameters: [
      ...getActionOperationRow(call, chainId),
      ...toParameterRows(call.dataDecoded?.parameters, { addressInfoIndex: txData.addressInfoIndex, safeAddress }),
    ],
    transfer: getCallTransfer(call, txData, native),
    approval: getCallApproval(call, txData),
  }))

const getActionOperationRow = (call: MultiSend, chainId: string): QueueTxRow[] => {
  if (call.operation !== Operation.DELEGATE) {
    return []
  }
  return [{ label: 'Operation', value: delegateBadge(isTrustedDelegateTarget(call.to, chainId)) }]
}

const delegateBadge = (trusted: boolean): QueueTxValue =>
  trusted
    ? { kind: 'badge', text: 'Delegate call', variant: 'outline' }
    : { kind: 'badge', text: 'Unexpected delegate call', variant: 'warning' }

const getBatchActions = (source: DrawerTxSource, native: NativeCurrency | undefined, failed: boolean): BatchActions => {
  if (source.detailsLoading) {
    return { state: 'loading' }
  }
  const txData = source.details?.txData
  if (!txData) {
    return failed ? { state: 'error' } : { state: 'ready', items: [] }
  }
  const calls = getMultiSendCalls(txData)
  return { state: 'ready', items: calls ? toBatchActions(calls, txData, source, native) : [] }
}

/** A swap's or bridge's calls when it is a batch, such as an approve then the order; undefined for a single call */
const getSwapActions = (
  source: DrawerTxSource,
  native: NativeCurrency | undefined,
  failed: boolean,
): BatchActions | undefined => {
  if (source.detailsLoading) {
    return { state: 'loading' }
  }
  const txData = source.details?.txData
  if (!txData) {
    return failed ? { state: 'error' } : undefined
  }
  const calls = getMultiSendCalls(txData)
  return calls && { state: 'ready', items: toBatchActions(calls, txData, source, native) }
}

const getOperationRow = (txData?: TransactionData | null): QueueTxRow[] => {
  if (txData?.operation !== Operation.DELEGATE) {
    return []
  }
  return [{ label: 'Operation', value: delegateBadge(!!txData.trustedDelegateCallTarget) }]
}

/** "1 USDC = 0.53 DAI" as the Safe level shows it: the limit price, or the execution price once filled */
export const getOrderPriceRow = (info: OrderTransactionInfo): QueueTxRow | undefined => {
  const isFilled = info.status === 'fulfilled'
  const price = isFilled ? getExecutionPrice(info) : getLimitPrice(info)
  if (!price || !Number.isFinite(price)) {
    return undefined
  }
  return {
    label: isFilled ? 'Execution price' : 'Limit price',
    value: text(`1 ${info.buyToken.symbol} = ${formatAmount(price)} ${info.sellToken.symbol}`),
  }
}

const ORDER_STATUSES: Record<OrderTransactionInfo['status'], string> = {
  presignaturePending: 'Execution needed',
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
    ? 'Partially filled'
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

/** "25% · 2.5 DAI sold", like the Safe level's progress; only limit and TWAP orders fill in parts */
const getFilledValue = (info: OrderTransactionInfo): QueueTxValue => {
  if (info.executedSellAmount == null || info.executedBuyAmount == null) {
    return UNAVAILABLE
  }
  const isBuy = info.kind === 'buy'
  const token = isBuy ? info.buyToken : info.sellToken
  const amount = formatAmount(getFilledAmount(info))
  const percent = Number(getFilledPercentage(info))
  return {
    kind: 'progress',
    percent: Math.min(Math.max(percent, 0), 100),
    text: `${percent}% · ${amount} ${token.symbol} ${isBuy ? 'bought' : 'sold'}`,
  }
}

const getFillRows = (info: OrderTransactionInfo): QueueTxRow[] => {
  const surplus = formatOrderSurplus(info)
  return [
    ...(isMarketOrder(info) ? [] : [{ label: 'Filled', value: getFilledValue(info) }]),
    ...(surplus ? [{ label: 'Surplus', value: text(surplus) }] : []),
  ]
}

const getExpiryValue = (validUntil: number): QueueTxValue => {
  const expiry = validUntil * 1000
  const date = formatDateTime(expiry)
  return text(expiry > Date.now() ? `${formatTimeInWords(expiry)} (${date})` : date)
}

const getTwapRows = (info: OrderTransactionInfo): QueueTxRow[] => {
  if (!isTwapOrderTxInfo(info)) {
    return []
  }
  const duration = getPeriod(Number(info.timeBetweenParts))
  return [
    { label: 'Parts', value: text(info.numberOfParts) },
    { label: 'Sell per part', value: text(formatTokenAmount(info.partSellAmount, info.sellToken)) },
    { label: 'Buy per part', value: text(`at least ${formatTokenAmount(info.minPartLimit, info.buyToken)}`) },
    ...(duration ? [{ label: 'Part duration', value: text(duration) }] : []),
  ]
}

const getOrderIdRows = (info: OrderTransactionInfo): QueueTxRow[] =>
  isSwapOrderTxInfo(info)
    ? [
        {
          label: 'Order ID',
          value: { kind: 'mono', text: info.uid.replace('0x', '').slice(0, 8), href: info.explorerUrl },
        },
      ]
    : []

const getSwapRows = (info: OrderTransactionInfo, status: SwapOrderStatus): QueueTxRow[] => {
  const price = getOrderPriceRow(info)
  return [
    { label: 'Order', value: text(getOrderLabel(info)) },
    ...(price ? [price] : []),
    { label: 'Expiry', value: getExpiryValue(info.validUntil) },
    { label: 'Status', value: text(status.label, status.tone) },
    ...getTwapRows(info),
    { label: 'Via', value: text('CoW Protocol') },
    ...getFillRows(info),
    ...getOrderIdRows(info),
  ]
}

/** The section after Security: Batch, Swap order or Contract call, or none for the types that fit in Summary */
export const getTypeSection = (
  source: DrawerTxSource,
  { native, expired, detailsError }: { native?: NativeCurrency; expired: boolean; detailsError: boolean },
): TypeSectionProps => {
  const { txInfo } = source.tx
  if (isLifiSwapTxInfo(txInfo) || isBridgeOrderTxInfo(txInfo)) {
    return getRouteSection(source, txInfo, native, detailsError)
  }
  if (!hasOwnSection(source.tx, source.chainId)) {
    return { kind: TypeSectionKind.NONE }
  }
  if (isOrderTxInfo(txInfo)) {
    return getOrderSection(source, txInfo, { native, expired, detailsError })
  }
  if (isMultiSendTxInfo(txInfo)) {
    return getBatchSection(source, txInfo, native, detailsError)
  }
  if (!isCustomTxInfo(txInfo)) {
    return { kind: TypeSectionKind.NONE }
  }
  return getContractCallSection(source, txInfo, native)
}

const getOrderSection = (
  source: DrawerTxSource,
  txInfo: OrderTransactionInfo,
  { native, expired, detailsError }: { native?: NativeCurrency; expired: boolean; detailsError: boolean },
): TypeSectionProps => {
  const status = getOrderStatus(txInfo, expired)
  const actions = getSwapActions(source, native, detailsError)
  return { kind: TypeSectionKind.SWAP_ORDER, status, rows: getSwapRows(txInfo, status), ...(actions && { actions }) }
}

/** A LI.FI swap's or bridge's price, fees and explorer link, then its calls when it is a batch */
const getRouteSection = (
  source: DrawerTxSource,
  txInfo: SwapTransactionInfo | BridgeAndSwapTransactionInfo,
  native: NativeCurrency | undefined,
  detailsError: boolean,
): TypeSectionProps => {
  const actions = getSwapActions(source, native, detailsError)
  const count = getMultiSendCalls(source.details?.txData)?.length
  return {
    kind: TypeSectionKind.BATCH,
    title: isBridgeOrderTxInfo(txInfo) ? 'Bridge' : 'Swap',
    summary: count ? getActionCount(count) : '',
    rows: getLifiRows(txInfo),
    ...(actions && { actions }),
  }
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
    { label: 'Call', value: { kind: 'code', method: 'multiSend', target: toParty(txInfo.to) } },
    { label: 'Total value', value: nativeValue(txInfo.value, native) },
  ],
  actions: getBatchActions(source, native, detailsError),
})

const getContractCallSection = (
  source: DrawerTxSource,
  txInfo: CustomTransactionInfo,
  native?: NativeCurrency,
): TypeSectionProps => {
  const txData = source.details?.txData
  return {
    kind: TypeSectionKind.CONTRACT_CALL,
    rows: [
      ...getOperationRow(txData),
      { label: 'Method', value: { kind: 'code', method: txInfo.methodName ?? 'Unknown method' } },
      ...(isZeroValue(txInfo.value) ? [] : [{ label: 'Value', value: nativeValue(txInfo.value, native) }]),
      ...(source.detailsLoading
        ? [{ label: 'Arguments', value: LOADING }]
        : toParameterRows(txData?.dataDecoded?.parameters, {
            addressInfoIndex: txData?.addressInfoIndex,
            safeAddress: source.safeAddress,
          })),
    ],
  }
}
