import type { SafeItem } from '@safe-global/views/hooks/safes/types'

export interface SafeAppMockupAccount {
  address: string
  name?: string
  fiatValue?: string
  _safeItem?: SafeItem
}

export interface SafeAppMockupProps {
  name: string
  highlight: 'switcher' | 'accounts' | 'none'
  accounts?: SafeAppMockupAccount[]
  // One entry per Safe and chain: multi-chain Safes contribute one per chain, so the total sums across networks.
  balanceSafes?: Pick<SafeItem, 'chainId' | 'address'>[]
}
