import groupBy from 'lodash/groupBy'
import { addDecimals } from './money'

/** The key of a Safe account across its networks: its address, whatever the case. */
export const safeKey = (address: string): string => address.toLowerCase()

/** The entries of each Safe account across its networks, one group per address, in the order first seen. */
export const groupByAddress = <T extends { address: string }>(entries: T[]): T[][] =>
  Object.values(groupBy(entries, (entry) => safeKey(entry.address)))

export type Subtotal = { total: string | null; isUnavailable: boolean; isPartial: boolean }

/** The sum of the totals that could be read: partial when some could not, unavailable when none could. */
export const subtotalOf = (entries: Array<{ total: string | null }>): Subtotal => {
  const readTotals = entries.flatMap((entry) => (entry.total === null ? [] : [entry.total]))
  const isUnavailable = readTotals.length === 0
  return {
    total: isUnavailable ? null : addDecimals(readTotals),
    isUnavailable,
    isPartial: !isUnavailable && readTotals.length < entries.length,
  }
}
