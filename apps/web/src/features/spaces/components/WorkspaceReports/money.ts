import { formatUnits, parseUnits } from 'ethers'
import { formatAmountPrecise, formatCurrencyExact } from '@safe-global/utils/utils/formatNumber'

const SCALE = 36
const MINUS = '−'
const QUANTITY_DIGITS = 6
const PERCENT = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})

export const EMPTY = '—'

/** The decimal string as an integer at 36 decimals, or null when the API sent no plain decimal. */
const toScaled = (value: string): bigint | null => {
  try {
    return parseUnits(value.trim(), SCALE)
  } catch {
    // A malformed amount is shown as a dash, never as a wrong number
    return null
  }
}

const fromScaled = (scaled: bigint): string => formatUnits(scaled, SCALE).replace(/\.0$/, '')

/** Exact sum of decimal strings; null when one of them is not a decimal. */
export const addDecimals = (values: string[]): string | null => {
  let sum = 0n
  for (const value of values) {
    const scaled = toScaled(value)
    if (scaled === null) {
      return null
    }
    sum += scaled
  }
  return fromScaled(sum)
}

/** Exact `a - b` of decimal strings; null when either is not a decimal. */
export const subtractDecimals = (a: string, b: string): string | null => {
  const [scaledA, scaledB] = [toScaled(a), toScaled(b)]
  return scaledA === null || scaledB === null ? null : fromScaled(scaledA - scaledB)
}

export const decimalSign = (value: string): -1 | 0 | 1 | null => {
  const scaled = toScaled(value)
  if (scaled === null) {
    return null
  }
  return scaled === 0n ? 0 : scaled > 0n ? 1 : -1
}

const withMinus = (text: string): string => text.replace('-', MINUS)

const formatDecimal = (value: string, format: (decimal: string) => string): string => {
  const scaled = toScaled(value)
  return scaled === null ? EMPTY : withMinus(format(fromScaled(scaled)))
}

/** "$18,558,546.50" from "18558546.5"; a minus sign for debt, "—" for a malformed amount. */
export const formatMoney = (value: string, currency: string): string =>
  formatDecimal(value, (decimal) => formatCurrencyExact(decimal, currency))

/** "+$1,200.00" or "−$1,200.00". */
export const formatSignedMoney = (value: string, currency: string): string =>
  formatDecimal(value, (decimal) => formatCurrencyExact(decimal, currency, true))

/** "1,302.44" from "1302.44"; at most 6 decimals, signed on request. */
export const formatQuantity = (value: string, signed = false): string =>
  formatDecimal(value, (decimal) => {
    const quantity = formatAmountPrecise(decimal, QUANTITY_DIGITS)
    return signed && decimalSign(decimal) === 1 ? `+${quantity}` : quantity
  })

/** "+2.6%" for a change against the value before it; undefined when there was nothing before. */
export const formatChangePercent = (change: string, current: string): string | undefined => {
  const previous = subtractDecimals(current, change)
  if (previous === null || decimalSign(previous) === 0) {
    return undefined
  }
  // A ratio for display only; the amounts themselves are never summed as numbers
  const ratio = Number(change) / Math.abs(Number(previous))
  return withMinus(PERCENT.format(ratio))
}
