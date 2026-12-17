import type { AddressInfo, TokenInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxParty, QueueTxValue } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { formatVisualAmount } from '@safe-global/utils/utils/formatters'
import type { NativeCurrency } from '../types'

export const LOADING: QueueTxValue = { kind: 'loading' }
export const UNAVAILABLE: QueueTxValue = { kind: 'unavailable' }

export const toParty = ({ value, name, logoUri }: AddressInfo): QueueTxParty => ({
  address: value,
  name: name ?? undefined,
  logoUri: logoUri ?? undefined,
})

export const partyValue = (address: AddressInfo): QueueTxValue => ({ kind: 'party', party: toParty(address) })

export const text = (value: string, tone?: 'muted' | 'warning' | 'success'): QueueTxValue => ({
  kind: 'text',
  text: value,
  tone,
})

/** "1.5 USDC" from a raw amount */
export const formatTokenAmount = (value: string, token: Pick<TokenInfo, 'decimals' | 'symbol'>): string =>
  `${formatVisualAmount(value, token.decimals)} ${token.symbol}`

export const tokenValue = (
  value: string,
  token: Pick<TokenInfo, 'decimals' | 'symbol' | 'logoUri'>,
  detail?: string,
): QueueTxValue => ({
  kind: 'token',
  amount: formatTokenAmount(value, token),
  logoUri: token.logoUri ?? undefined,
  detail,
})

const parseValue = (value: string | null | undefined): bigint | undefined => {
  if (!value) {
    return undefined
  }
  try {
    return BigInt(value)
  } catch {
    return undefined
  }
}

/** True only for a value that reads as zero; a missing or unreadable value is not zero */
export const isZeroValue = (value: string | null | undefined): boolean => parseValue(value) === 0n

/** A native value as a row shows it: "0 ETH" only for a real zero, unavailable when the amount or currency is unknown */
export const nativeValue = (value: string | null | undefined, native?: NativeCurrency): QueueTxValue => {
  const amount = parseValue(value)
  if (!native || amount === undefined) {
    return UNAVAILABLE
  }
  return text(`${formatVisualAmount(amount, native.decimals)} ${native.symbol}`)
}

/** A native value, or undefined when it is zero or the chain's currency is unknown */
export const formatNativeValue = (value: string | null | undefined, native?: NativeCurrency): string | undefined => {
  const amount = parseValue(value)
  if (!native || !amount) {
    return undefined
  }
  return `${formatVisualAmount(amount, native.decimals)} ${native.symbol}`
}
