import type { SettingsChangeTransaction, Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxRow, QueueTxValue } from '@safe-global/views/features/spaces/components/QueueTxDrawer'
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
import { LOADING, partyValue, text, tokenValue } from './format'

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
  if (
    (isTransferTxInfo(txInfo) && isIncomingTransfer(txInfo)) ||
    isVaultRedeemTxInfo(txInfo) ||
    isStakingTxWithdrawInfo(txInfo)
  ) {
    return 'To'
  }
  if (
    isSettingsChangeTxInfo(txInfo) ||
    isCancellationTxInfo(txInfo) ||
    isMigrateToL2TxInfo(txInfo) ||
    isOrderTxInfo(txInfo) ||
    isLifiSwapTxInfo(txInfo) ||
    isBridgeOrderTxInfo(txInfo)
  ) {
    return 'Safe'
  }
  return 'From'
}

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
    // An unknown side can't say which amount is the bound, so neither is qualified
    return [
      {
        label: 'Sell',
        value: tokenValue(txInfo.sellAmount, txInfo.sellToken, txInfo.kind === 'buy' ? 'maximum' : undefined),
      },
      {
        label: 'Buy',
        value: tokenValue(txInfo.buyAmount, txInfo.buyToken, txInfo.kind === 'sell' ? 'minimum' : undefined),
      },
    ]
  }
  if (isLifiSwapTxInfo(txInfo)) {
    return [
      { label: 'Sell', value: tokenValue(txInfo.fromAmount, txInfo.fromToken) },
      { label: 'Buy', value: tokenValue(txInfo.toAmount, txInfo.toToken, 'minimum') },
    ]
  }
  if (isBridgeOrderTxInfo(txInfo)) {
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
  if (isSettingsChangeTxInfo(txInfo) || isCancellationTxInfo(txInfo) || isMigrateToL2TxInfo(txInfo)) return []
  if (isTransferTxInfo(txInfo)) {
    return isIncomingTransfer(txInfo)
      ? [{ label: 'From', value: partyValue(txInfo.sender) }]
      : [{ id: 'to', label: 'To', value: partyValue(txInfo.recipient) }]
  }
  // Kiln is named with the amount, and a batch's contract in its own section
  if (isAnyStakingTxInfo(txInfo) || isMultiSendTxInfo(txInfo)) return []
  if (isVaultDepositTxInfo(txInfo) || isVaultRedeemTxInfo(txInfo)) {
    const vault = partyValue({ value: txInfo.vaultInfo.address, name: txInfo.vaultInfo.name })
    return [isVaultDepositTxInfo(txInfo) ? { id: 'to', label: 'To', value: vault } : { label: 'From', value: vault }]
  }
  // Read afresh: the guards above narrow `txInfo` past what a custom call can be
  const custom = source.tx.txInfo
  return isCustomTxInfo(custom) ? [{ id: 'to', label: 'To', value: partyValue(custom.to) }] : []
}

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

/** The title already says what changes, so only the addresses and numbers involved */
const getSettingsRows = (tx: Transaction, txInfo: SettingsChangeTransaction): QueueTxRow[] => {
  const { settingsInfo } = txInfo
  switch (settingsInfo?.type) {
    case 'ADD_OWNER':
      return [
        { label: 'Add', value: partyValue(settingsInfo.owner) },
        confirmationsRow(threshold(tx), settingsInfo.threshold),
      ]
    case 'REMOVE_OWNER':
      return [
        { label: 'Remove', value: partyValue(settingsInfo.owner) },
        confirmationsRow(threshold(tx), settingsInfo.threshold),
      ]
    case 'SWAP_OWNER':
      return [
        { label: 'Remove', value: partyValue(settingsInfo.oldOwner) },
        { label: 'Add', value: partyValue(settingsInfo.newOwner) },
      ]
    case 'CHANGE_THRESHOLD':
      return [confirmationsRow(threshold(tx), settingsInfo.threshold)]
    case 'ENABLE_MODULE':
    case 'DISABLE_MODULE':
      return [{ label: 'Contract', value: partyValue(settingsInfo.module) }]
    case 'SET_GUARD':
      return [{ label: 'Contract', value: partyValue(settingsInfo.guard) }]
    case 'SET_MODULE_GUARD':
      return [{ label: 'Contract', value: partyValue(settingsInfo.moduleGuard) }]
    case 'SET_FALLBACK_HANDLER':
      return [{ label: 'Contract', value: partyValue(settingsInfo.handler) }]
    case 'CHANGE_MASTER_COPY':
      return [{ label: 'Contract', value: partyValue(settingsInfo.implementation) }]
    default:
      return []
  }
}

/** The hash approveHash signs, read from the decoded call once the details load */
const getApprovedHash = (source: DrawerTxSource): QueueTxValue => {
  if (source.detailsLoading) return LOADING
  const parameter = source.details?.txData?.dataDecoded?.parameters?.[0]?.value
  return typeof parameter === 'string' ? { kind: 'mono', text: parameter } : text('Unknown', 'muted')
}

/** The rows of a type whose details fit in Summary. Batch, swap orders and contract calls get their own section. */
export const getTypeRows = (source: DrawerTxSource, native?: NativeCurrency): QueueTxRow[] => {
  const { tx } = source
  const { txInfo } = tx
  const amount = getQueueAmount(txInfo, native)
  const amountRow = (label: string): QueueTxRow[] =>
    amount
      ? [
          {
            id: 'amount',
            label,
            value: { kind: 'token', amount: formatQueueAmount(amount), logoUri: amount.logoUri ?? undefined },
          },
        ]
      : []

  if (isSettingsChangeTxInfo(txInfo)) return getSettingsRows(tx, txInfo)
  if (isCancellationTxInfo(txInfo)) {
    const nonce = getNonce(tx)
    return [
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
  }
  if (isTransferTxInfo(txInfo)) return amountRow('Amount')
  if (isLifiSwapTxInfo(txInfo)) return [{ label: 'Via', value: text(LIFI) }]
  if (isBridgeOrderTxInfo(txInfo)) {
    return [
      { id: 'amount', label: 'Amount', value: tokenValue(txInfo.fromAmount, txInfo.fromToken) },
      { label: 'Recipient', value: partyValue(txInfo.recipient) },
      { label: 'Via', value: text(LIFI) },
    ]
  }
  if (isStakingTxDepositInfo(txInfo)) return [...amountRow('Amount'), VIA_KILN, validatorsRow(txInfo.numValidators)]
  if (isStakingTxExitInfo(txInfo)) return [VIA_KILN, validatorsRow(txInfo.numValidators)]
  if (isStakingTxWithdrawInfo(txInfo)) return [...amountRow('Amount'), VIA_KILN]
  if (isVaultDepositTxInfo(txInfo) || isVaultRedeemTxInfo(txInfo)) return amountRow('Amount')
  // The title says which call, and To names the parent Safe
  if (isNestedConfirmationTxInfo(txInfo) && isCustomTxInfo(txInfo) && !isExecTxInfo(txInfo)) {
    return [{ label: 'Hash', value: getApprovedHash(source) }]
  }
  return []
}

/** Batch, swap order and contract call details are long, so they get their own section */
export const hasOwnSection = (tx: Transaction): boolean => {
  const { txInfo } = tx
  if (isMultiSendTxInfo(txInfo) || isOrderTxInfo(txInfo)) return true
  return (
    isCustomTxInfo(txInfo) &&
    !isCancellationTxInfo(txInfo) &&
    !isNestedConfirmationTxInfo(txInfo) &&
    !isMigrateToL2TxInfo(txInfo)
  )
}
