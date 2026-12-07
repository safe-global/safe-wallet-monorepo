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
import { formatQueueAmount, getNonce, getQueueAmount, getSettingsSummary } from '../../utils'
import type { DrawerTxSource, NativeCurrency } from '../types'
import { LOADING, partyValue, text, tokenValue } from './format'

const LIFI = 'LI.FI'
const KILN = 'Kiln'

const network = (name: string, logoUri?: string | null, tone?: 'warning'): QueueTxValue => ({
  kind: 'network',
  name,
  logoUri: logoUri ?? undefined,
  tone,
})

const thisNetwork = (source: DrawerTxSource): QueueTxValue =>
  network(source.chain?.chainName ?? `Chain ${source.chainId}`, source.chain?.chainLogoUri)

/** This Safe in full: From when it sends, To when it receives, else Safe */
const getSafeRow = (source: DrawerTxSource, safeName?: string): QueueTxRow => {
  const { txInfo } = source.tx
  const label = isTransferTxInfo(txInfo) ? (isIncomingTransfer(txInfo) ? 'To' : 'From') : 'Safe'
  return { label, value: partyValue({ value: source.safeAddress, name: safeName }) }
}

/** Where and when: the network, the nonce and when the transaction was created */
const getDetailRows = (source: DrawerTxSource): QueueTxRow[] => {
  const { tx } = source
  const nonce = getNonce(tx)
  return [
    // A bridge names this network as its From
    ...(isBridgeOrderTxInfo(tx.txInfo) ? [] : [{ label: 'Network', value: thisNetwork(source) }]),
    ...(nonce === undefined ? [] : [{ label: 'Nonce', value: text(`#${nonce}`) }]),
    {
      label: 'Created',
      value: text(`${formatDate(tx.timestamp)}, ${formatTime(tx.timestamp)} · ${formatTimeInWords(tx.timestamp)}`),
    },
  ]
}

/** Who it goes from and to, the details of its type, then where and when */
export const getSummaryRows = (source: DrawerTxSource, native?: NativeCurrency, safeName?: string): QueueTxRow[] => {
  const safe = getSafeRow(source, safeName)
  const flow = getFlowRows(source)
  const { txInfo } = source.tx
  const parties = isTransferTxInfo(txInfo) && isIncomingTransfer(txInfo) ? [...flow, safe] : [safe, ...flow]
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
      : [{ label: 'To', value: partyValue(txInfo.recipient) }]
  }
  if (isAnyStakingTxInfo(txInfo)) return [{ label: 'Via', value: text(KILN) }]
  if (isVaultDepositTxInfo(txInfo) || isVaultRedeemTxInfo(txInfo)) {
    const vault = partyValue({ value: txInfo.vaultInfo.address, name: txInfo.vaultInfo.name })
    return [{ label: isVaultDepositTxInfo(txInfo) ? 'To' : 'From', value: vault }]
  }
  // Read afresh: the guards above narrow `txInfo` past what a custom call can be
  const custom = source.tx.txInfo
  return isCustomTxInfo(custom) ? [{ label: 'To', value: partyValue(custom.to) }] : []
}

const threshold = (tx: Transaction): number | undefined =>
  isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo.confirmationsRequired : undefined

const confirmationsRow = (current: number | undefined, next: number): QueueTxRow => ({
  label: 'Required confirmations',
  value: text(current === undefined ? String(next) : current === next ? `${next} (unchanged)` : `${current} → ${next}`),
})

const getSettingsRows = (tx: Transaction, txInfo: SettingsChangeTransaction): QueueTxRow[] => {
  const change = { label: 'Change', value: text(getSettingsSummary(txInfo)) }
  const { settingsInfo } = txInfo
  switch (settingsInfo?.type) {
    case 'ADD_OWNER':
      return [
        { label: 'Add signer', value: partyValue(settingsInfo.owner) },
        confirmationsRow(threshold(tx), settingsInfo.threshold),
      ]
    case 'REMOVE_OWNER':
      return [
        { label: 'Remove signer', value: partyValue(settingsInfo.owner) },
        confirmationsRow(threshold(tx), settingsInfo.threshold),
      ]
    case 'SWAP_OWNER':
      return [
        { label: 'Remove signer', value: partyValue(settingsInfo.oldOwner) },
        { label: 'Add signer', value: partyValue(settingsInfo.newOwner) },
      ]
    case 'CHANGE_THRESHOLD':
      return [confirmationsRow(threshold(tx), settingsInfo.threshold)]
    case 'ENABLE_MODULE':
    case 'DISABLE_MODULE':
      return [change, { label: 'Module', value: partyValue(settingsInfo.module) }]
    case 'SET_GUARD':
      return [change, { label: 'Guard', value: partyValue(settingsInfo.guard) }]
    case 'SET_MODULE_GUARD':
      return [change, { label: 'Module guard', value: partyValue(settingsInfo.moduleGuard) }]
    case 'SET_FALLBACK_HANDLER':
      return [change, { label: 'Fallback handler', value: partyValue(settingsInfo.handler) }]
    case 'CHANGE_MASTER_COPY':
      return [change, { label: 'Implementation', value: partyValue(settingsInfo.implementation) }]
    default:
      return [change]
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
      ? [{ label, value: { kind: 'token', amount: formatQueueAmount(amount), logoUri: amount.logoUri ?? undefined } }]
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
      { label: 'Amount', value: tokenValue(txInfo.fromAmount, txInfo.fromToken) },
      { label: 'Recipient', value: partyValue(txInfo.recipient) },
      { label: 'Via', value: text(LIFI) },
    ]
  }
  if (isStakingTxDepositInfo(txInfo)) {
    return [
      ...amountRow('Stake'),
      { label: 'Validators', value: text(`${txInfo.numValidators} validator${maybePlural(txInfo.numValidators)}`) },
    ]
  }
  if (isStakingTxExitInfo(txInfo)) {
    return [
      { label: 'Validators', value: text(`${txInfo.numValidators} validator${maybePlural(txInfo.numValidators)}`) },
    ]
  }
  if (isStakingTxWithdrawInfo(txInfo)) return amountRow('Claim')
  if (isVaultDepositTxInfo(txInfo) || isVaultRedeemTxInfo(txInfo)) return amountRow('Amount')
  if (isNestedConfirmationTxInfo(txInfo) && isCustomTxInfo(txInfo)) {
    const method = isExecTxInfo(txInfo) ? 'execTransaction' : 'approveHash'
    return [
      { label: 'Call', value: { kind: 'code', method, target: txInfo.to.name ?? 'the parent Safe' } },
      ...(method === 'approveHash' ? [{ label: 'Transaction hash', value: getApprovedHash(source) }] : []),
    ]
  }
  if (isMigrateToL2TxInfo(txInfo)) return [{ label: 'Change', value: text('Migrate base contract') }]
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
