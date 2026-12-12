import { useMemo } from 'react'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import type { AssetsSafe } from './utils'

/** Each Safe's name by lowercased address: its Space name first, as on the Safe accounts page, then the address book's */
export const useSafeNames = (safes: AssetsSafe[]): Record<string, string> => {
  const getName = useSafeNameResolver()

  return useMemo(
    () =>
      Object.fromEntries(
        safes.map((safe) => [safe.address.toLowerCase(), getName(safe.address, safe.chainIds[0], safe.name)]),
      ),
    [safes, getName],
  )
}
