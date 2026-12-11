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

/** A native value as a row shows it: "0 ETH" only for a real zero, unavailable when the amount or currency is unknown */
export const nativeValue = (value: string | null | undefined, native?: NativeCurrency): QueueTxValue => {
  if (!native || !value) return UNAVAILABLE
  try {
    BigInt(value)
  } catch {
    return UNAVAILABLE
  }
  return text(`${formatVisualAmount(value, native.decimals)} ${native.symbol}`)
}

/** A native value, or undefined when it is zero or the chain's currency is unknown */
export const formatNativeValue = (value: string | null | undefined, native?: NativeCurrency): string | undefined => {
  if (!value || !native) return undefined
  try {
    if (BigInt(value) === 0n) return undefined
  } catch {
    return undefined
  }
  return `${formatVisualAmount(value, native.decimals)} ${native.symbol}`
}
