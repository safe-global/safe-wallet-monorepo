import type {
  BridgeAndSwapTransactionInfo,
  SwapTransactionInfo,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxRow, QueueTxValue } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { getTotalBridgeFee } from '@safe-global/utils/components/confirmation-views/BridgeTransaction/getTotalBridgeFee'
import { formatAmount } from '@safe-global/utils/utils/formatNumber'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { formatUnits } from 'ethers'
import { isLifiSwapTxInfo } from '@/utils/transaction-guards'
import { formatTokenAmount, text, UNAVAILABLE } from './format'

type LifiTxInfo = SwapTransactionInfo | BridgeAndSwapTransactionInfo

/** What leaves the Safe for a bridge: the amount plus LI.FI's fees, which the approval covers too */
export const getBridgeSentAmount = (txInfo: BridgeAndSwapTransactionInfo): string =>
  (BigInt(txInfo.fromAmount) + (getTotalBridgeFee(txInfo.fees) ?? 0n)).toString()

/** "1 DAI = 0.995 USDC", in the Safe level's direction */
const getPriceRows = (txInfo: SwapTransactionInfo): QueueTxRow[] => {
  const from = Number(formatUnits(txInfo.fromAmount, txInfo.fromToken.decimals))
  const to = Number(formatUnits(txInfo.toAmount, txInfo.toToken.decimals))
  const price = to / from
  if (!Number.isFinite(price) || price === 0) {
    return []
  }
  return [
    {
      label: 'Price',
      value: text(`1 ${txInfo.fromToken.symbol} = ${formatAmount(price)} ${txInfo.toToken.symbol}`),
    },
  ]
}

/** The gateway gives fees in the sell token, as the Safe level reads them */
const getFeeValue = (txInfo: LifiTxInfo): QueueTxValue => {
  const fee = getTotalBridgeFee(txInfo.fees)
  return fee === null ? UNAVAILABLE : text(formatTokenAmount(fee.toString(), txInfo.fromToken))
}

const getExplorerRows = (url: string | null): QueueTxRow[] => {
  if (!url) {
    return []
  }
  const id = url.split('/').filter(Boolean).pop() ?? url
  return [{ label: 'LI.FI explorer', value: { kind: 'mono', text: shortenAddress(id), href: url } }]
}

/** The details the Safe level shows below a LI.FI swap's or bridge's amounts */
export const getLifiRows = (txInfo: LifiTxInfo): QueueTxRow[] =>
  isLifiSwapTxInfo(txInfo)
    ? [
        ...getPriceRows(txInfo),
        { label: 'Fees', value: getFeeValue(txInfo) },
        ...getExplorerRows(txInfo.lifiExplorerUrl),
      ]
    : [{ label: 'Fees', value: getFeeValue(txInfo) }, ...getExplorerRows(txInfo.explorerUrl)]
