import type {
  AddressInfo,
  BridgeAndSwapTransactionInfo,
  SettingsChangeTransaction,
  Transaction,
  VaultDepositTransactionInfo,
  VaultRedeemTransactionInfo,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { OrderTransactionInfo, StakingTxInfo } from '@safe-global/store/gateway/types'
import type { QueueTxRow, QueueTxValue } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { formatDate, formatTime, formatTimeInWords } from '@safe-global/utils/utils/date'
import { maybePlural } from '@safe-global/utils/utils/formatters'
import {
  isAnyStakingTxInfo,
  isBridgeOrderTxInfo,
  isCancellationTxInfo,
  isCustomTxInfo,
  isExecTxInfo,
  isIncomingTransfer,
  isLifiSwapTxInfo,
  isMigrateToL2TxInfo,
  isSafeMigrationTxData,
  isMultiSendTxInfo,
  isMultisigExecutionInfo,
  isNestedConfirmationTxInfo,
  isOrderTxInfo,
  isSettingsChangeTxInfo,
  isStakingTxDepositInfo,
  isStakingTxExitInfo,
  isStakingTxWithdrawInfo,
  isTransferTxInfo,
  isVaultDepositTxInfo,
  isVaultRedeemTxInfo,
} from '@/utils/transaction-guards'
import { formatQueueAmount, getNonce, getQueueAmount } from '../../utils'
import type { DrawerTxSource, NativeCurrency } from '../types'
import { LOADING, partyValue, text, tokenValue, UNAVAILABLE } from './format'
import { getBridgeSentAmount } from './lifi'
import { getRecipientRows } from './recipient'
import { getSpendingLimitRows, isSpendingLimitCall } from './spendingLimit'

const LIFI = 'LI.FI'
const VIA_KILN: QueueTxRow = { label: 'Via', value: { kind: 'text', text: 'Kiln' } }

const validatorsRow = (count: number): QueueTxRow => ({
  label: 'Validators',
  value: { kind: 'text', text: `${count} validator${maybePlural(count)}` },
})

const network = (name: string, logoUri?: string | null, tone?: 'warning'): QueueTxValue => ({
  kind: 'network',
  name,
  logoUri: logoUri ?? undefined,
  tone,
})

const thisNetwork = (source: DrawerTxSource): QueueTxValue =>
  network(source.chain?.chainName ?? `Chain ${source.chainId}`, source.chain?.chainLogoUri)

/**
 * What this Safe is to the transaction: To when funds come in, Safe when it acts on itself or trades with no
 * counterparty (settings, rejections, migrations, swaps, bridges), else From
 */
const getSafeLabel = (txInfo: Transaction['txInfo']): 'From' | 'To' | 'Safe' => {
  if (isFundsIn(txInfo)) {
    return 'To'
  }
  if (isSafeOnly(txInfo)) {
    return 'Safe'
  }
  return 'From'
}

const isFundsIn = (txInfo: Transaction['txInfo']): boolean =>
  (isTransferTxInfo(txInfo) && isIncomingTransfer(txInfo)) ||
  isVaultRedeemTxInfo(txInfo) ||
  isStakingTxWithdrawInfo(txInfo)

const isSafeOnly = (txInfo: Transaction['txInfo']): boolean =>
  isSettingsChangeTxInfo(txInfo) ||
  isCancellationTxInfo(txInfo) ||
  isMigrateToL2TxInfo(txInfo) ||
  isOrderTxInfo(txInfo) ||
  isLifiSwapTxInfo(txInfo) ||
  isBridgeOrderTxInfo(txInfo)

/** Where and when: the network, the nonce and when the transaction was created */
const getDetailRows = (source: DrawerTxSource): QueueTxRow[] => {
  const { tx } = source
  const nonce = getNonce(tx)
  return [
    // A bridge names this network as its From
    ...(isBridgeOrderTxInfo(tx.txInfo) ? [] : [{ label: 'Network', value: thisNetwork(source) }]),
    ...(nonce === undefined ? [] : [{ id: 'nonce', label: 'Nonce', value: text(`#${nonce}`) }]),
    {
      label: 'Created',
      value: text(`${formatDate(tx.timestamp)}, ${formatTime(tx.timestamp)} · ${formatTimeInWords(tx.timestamp)}`),
    },
  ]
}

/** The same order for every type: From, To, the amount and the type's details, then network, nonce and time */
export const getSummaryRows = (source: DrawerTxSource, native?: NativeCurrency, safeName?: string): QueueTxRow[] => {
  const label = getSafeLabel(source.tx.txInfo)
  const safe = { label, value: partyValue({ value: source.safeAddress, name: safeName }) }
  const flow = getFlowRows(source)
  const parties = label === 'To' ? [...flow, safe] : [safe, ...flow]
  return [...parties, ...getTypeRows(source, native), ...getDetailRows(source)]
}

/** Who or what the transaction goes to or comes from, other than this Safe */
export const getFlowRows = (source: DrawerTxSource): QueueTxRow[] => {
  const { txInfo } = source.tx
  if (isOrderTxInfo(txInfo)) {
    return [...getOrderFlowRows(txInfo), ...getRecipientRows(txInfo, source.safeAddress)]
  }
  if (isLifiSwapTxInfo(txInfo)) {
    return [
      { label: 'Sell', value: tokenValue(txInfo.fromAmount, txInfo.fromToken) },
      { label: 'Buy', value: tokenValue(txInfo.toAmount, txInfo.toToken, 'minimum') },
      ...getRecipientRows(txInfo, source.safeAddress),
    ]
  }
  if (isBridgeOrderTxInfo(txInfo)) {
    return getBridgeFlowRows(source, txInfo)
  }
  if (hasNoCounterparty(txInfo)) {
    return []
  }
  return getCounterpartyRows(txInfo)
}

/** An unknown side can't say which amount is the bound, so neither is qualified */
const getOrderFlowRows = (txInfo: OrderTransactionInfo): QueueTxRow[] => [
  {
    label: 'Sell',
    value: tokenValue(txInfo.sellAmount, txInfo.sellToken, txInfo.kind === 'buy' ? 'maximum' : undefined),
  },
  {
    label: 'Buy',
    value: tokenValue(txInfo.buyAmount, txInfo.buyToken, txInfo.kind === 'sell' ? 'minimum' : undefined),
  },
]

const getBridgeFlowRows = (source: DrawerTxSource, txInfo: BridgeAndSwapTransactionInfo): QueueTxRow[] => {
  const destination = source.chains.find((chain) => chain.chainId === txInfo.toChain)
  return [
    { label: 'From', value: thisNetwork(source) },
    {
      id: 'to',
      label: 'To',
      value: destination
        ? network(destination.chainName, destination.chainLogoUri)
        : network(`Unknown network · ${txInfo.toChain}`, undefined, 'warning'),
    },
  ]
}

/** Kiln is named with the amount, and a batch's contract in its own section */
const hasNoCounterparty = (txInfo: Transaction['txInfo']): boolean =>
  isSettingsChangeTxInfo(txInfo) ||
  isCancellationTxInfo(txInfo) ||
  isAnyStakingTxInfo(txInfo) ||
  isMultiSendTxInfo(txInfo)

const getCounterpartyRows = (txInfo: Transaction['txInfo']): QueueTxRow[] => {
  if (isTransferTxInfo(txInfo)) {
    return isIncomingTransfer(txInfo)
      ? [{ label: 'From', value: partyValue(txInfo.sender) }]
      : [{ id: 'to', label: 'To', value: partyValue(txInfo.recipient) }]
  }
  if (isVaultDepositTxInfo(txInfo)) {
    return [{ id: 'to', label: 'To', value: vaultValue(txInfo) }]
  }
  if (isVaultRedeemTxInfo(txInfo)) {
    return [{ label: 'From', value: vaultValue(txInfo) }]
  }
  return isCustomTxInfo(txInfo) ? [{ id: 'to', label: 'To', value: partyValue(txInfo.to) }] : []
}

const vaultValue = (txInfo: VaultDepositTransactionInfo | VaultRedeemTransactionInfo): QueueTxValue =>
  partyValue({ value: txInfo.vaultInfo.address, name: txInfo.vaultInfo.name })

const threshold = (tx: Transaction): number | undefined =>
  isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo.confirmationsRequired : undefined

const confirmationsRow = (current: number | undefined, next: number): QueueTxRow => ({
  label: 'Threshold',
  value: text(
    current === undefined
      ? `${next} signature${maybePlural(next)}`
      : current === next
        ? `${next} signature${maybePlural(next)} (unchanged)`
        : `${current} → ${next} signature${maybePlural(next)}`,
  ),
})

type SettingsInfo = NonNullable<SettingsChangeTransaction['settingsInfo']>
type SettingsRows<T extends SettingsInfo = SettingsInfo> = (info: T, current?: number) => QueueTxRow[]

/** Says what the address is, since the title alone doesn't say which module or guard */
const addressRow = (label: string, address: AddressInfo | null): QueueTxRow[] => [
  { label, value: address ? partyValue(address) : UNAVAILABLE },
]

/** The title already says what changes, so only the addresses and numbers involved */
const SETTINGS_ROWS: { [K in SettingsInfo['type']]?: SettingsRows<Extract<SettingsInfo, { type: K }>> } = {
  ADD_OWNER: (info, current) => [
    { label: 'Add', value: partyValue(info.owner) },
    confirmationsRow(current, info.threshold),
  ],
  REMOVE_OWNER: (info, current) => [
    { label: 'Remove', value: partyValue(info.owner) },
    confirmationsRow(current, info.threshold),
  ],
  SWAP_OWNER: (info) => [
    { label: 'Remove', value: partyValue(info.oldOwner) },
    { label: 'Add', value: partyValue(info.newOwner) },
  ],
  CHANGE_THRESHOLD: (info, current) => [confirmationsRow(current, info.threshold)],
  ENABLE_MODULE: (info) => addressRow('Module', info.module),
  DISABLE_MODULE: (info) => addressRow('Module', info.module),
  SET_GUARD: (info) => addressRow('Guard', info.guard),
  DELETE_GUARD: (info) => addressRow('Guard', info.guard),
  SET_MODULE_GUARD: (info) => addressRow('Module guard', info.moduleGuard),
  DELETE_MODULE_GUARD: (info) => addressRow('Module guard', info.moduleGuard),
  SET_FALLBACK_HANDLER: (info) => addressRow('Fallback handler', info.handler),
  CHANGE_MASTER_COPY: (info) => addressRow('Implementation', info.implementation),
}

const getSettingsRows = (tx: Transaction, txInfo: SettingsChangeTransaction): QueueTxRow[] => {
  const { settingsInfo } = txInfo
  if (!settingsInfo) {
    return []
  }
  // TypeScript can't pair a union member with its own entry, so the lookup is widened
  const getRows = SETTINGS_ROWS[settingsInfo.type] as SettingsRows | undefined
  return getRows ? getRows(settingsInfo, threshold(tx)) : []
}

/** The hash approveHash signs, read from the decoded call once the details load */
const getApprovedHash = (source: DrawerTxSource): QueueTxValue => {
  if (source.detailsLoading) {
    return LOADING
  }
  const parameter = source.details?.txData?.dataDecoded?.parameters?.[0]?.value
  return typeof parameter === 'string' ? { kind: 'mono', text: parameter } : text('Unknown', 'muted')
}

/** The rows of a type whose details fit in Summary. Batch, swap orders and contract calls get their own section. */
export const getTypeRows = (source: DrawerTxSource, native?: NativeCurrency): QueueTxRow[] => {
  const { tx } = source
  const { txInfo } = tx
  if (isSettingsChangeTxInfo(txInfo)) {
    return getSettingsRows(tx, txInfo)
  }
  if (isSpendingLimitCall(txInfo, source.chainId)) {
    return getSpendingLimitRows(source, txInfo, native)
  }
  if (isCustomTxInfo(txInfo)) {
    return getCustomRows(source)
  }
  if (isAmountOnly(txInfo)) {
    return getAmountRows(txInfo, native)
  }
  if (isLifiSwapTxInfo(txInfo)) {
    return [{ label: 'Via', value: text(LIFI) }]
  }
  if (isBridgeOrderTxInfo(txInfo)) {
    return [
      { id: 'amount', label: 'Amount', value: tokenValue(getBridgeSentAmount(txInfo), txInfo.fromToken) },
      { label: 'Recipient', value: partyValue(txInfo.recipient) },
      { label: 'Via', value: text(LIFI) },
    ]
  }
  if (isAnyStakingTxInfo(txInfo)) {
    return getStakingRows(txInfo, native)
  }
  return []
}

const getAmountRows = (txInfo: Transaction['txInfo'], native?: NativeCurrency): QueueTxRow[] => {
  const amount = getQueueAmount(txInfo, native)
  if (!amount) {
    return []
  }
  return [
    {
      id: 'amount',
      label: 'Amount',
      value: { kind: 'token', amount: formatQueueAmount(amount), logoUri: amount.logoUri ?? undefined },
    },
  ]
}

const isAmountOnly = (txInfo: Transaction['txInfo']): boolean =>
  isTransferTxInfo(txInfo) || isVaultDepositTxInfo(txInfo) || isVaultRedeemTxInfo(txInfo)

const getStakingRows = (txInfo: StakingTxInfo, native?: NativeCurrency): QueueTxRow[] => {
  if (isStakingTxDepositInfo(txInfo)) {
    return [...getAmountRows(txInfo, native), VIA_KILN, validatorsRow(txInfo.numValidators)]
  }
  if (isStakingTxExitInfo(txInfo)) {
    return [VIA_KILN, validatorsRow(txInfo.numValidators)]
  }
  return [...getAmountRows(txInfo, native), VIA_KILN]
}

/** Only rejections and nested approvals among contract calls fit in Summary */
const getCustomRows = (source: DrawerTxSource): QueueTxRow[] => {
  const { tx } = source
  if (isCancellationTxInfo(tx.txInfo)) {
    return getCancellationRows(getNonce(tx))
  }
  if (isMigrateToL2TxInfo(tx.txInfo)) {
    return isSafeMigrationTxData(source.details?.txData) ? [MIGRATION_EFFECT] : []
  }
  // The title says which call, and To names the parent Safe
  if (isNestedConfirmationTxInfo(tx.txInfo) && !isExecTxInfo(tx.txInfo)) {
    return [{ label: 'Hash', value: getApprovedHash(source) }]
  }
  return []
}

const MIGRATION_EFFECT: QueueTxRow = {
  label: 'Effect',
  value: text('Moves this Safe to a supported base contract. It keeps its signers, funds and address.'),
}

const getCancellationRows = (nonce: number | undefined): QueueTxRow[] => [
  {
    label: 'Effect',
    value: text(
      nonce === undefined
        ? 'Sends no funds. Executing it replaces every other transaction at its nonce.'
        : `Sends no funds. Executing it replaces every other transaction with nonce #${nonce}.`,
    ),
  },
  { label: 'Cost', value: text('Gas only') },
]

export const hasOwnSection = (tx: Transaction, chainId: string): boolean => {
  const { txInfo } = tx
  if (isSpendingLimitCall(txInfo, chainId)) {
    return false
  }
  if (isMultiSendTxInfo(txInfo) || isOrderTxInfo(txInfo)) {
    return true
  }
  return isCustomTxInfo(txInfo) && !isCancellationTxInfo(txInfo) && !isNestedConfirmationTxInfo(txInfo)
}
