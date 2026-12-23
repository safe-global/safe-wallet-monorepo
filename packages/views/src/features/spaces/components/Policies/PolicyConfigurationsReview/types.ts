import type { ReactNode } from 'react'

export type ConfigurationChange = 'added' | 'removed'

export type ReviewRecipient = {
  address: string
  /** The recipient's name, address and copy button. */
  identity: ReactNode
  change?: ConfigurationChange
}

export type ReviewTokenTransfers = {
  id: string
  /** The token's contract, which the native asset does not have. */
  address?: string
  /** The token's contract as the app renders it, in full; without it, the address is shown short. */
  addressValue?: ReactNode
  symbol: string
  icon: ReactNode
  change?: ConfigurationChange
  recipients: ReviewRecipient[]
  /** What the token's configurations are on chain. */
  contractData: ReactNode
}

export type ReviewConfiguration = {
  id: string
  title: string
  description?: string
  change?: ConfigurationChange
  /** What the configuration is on chain. */
  contractData: ReactNode
}
