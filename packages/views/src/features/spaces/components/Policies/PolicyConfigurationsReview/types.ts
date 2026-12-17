import type { ReactNode } from 'react'

export type ConfigurationChange = 'added' | 'removed'

export type ReviewRecipient = {
  address: string
  /** The recipient's name, address and copy button. */
  identity: ReactNode
  change?: ConfigurationChange
}

export type ReviewTokenTransfers = {
  address: string
  symbol: string
  icon: ReactNode
  change?: ConfigurationChange
  recipients: ReviewRecipient[]
  /** What the token's rules are on chain. */
  contractData: ReactNode
}

export type ReviewRule = {
  id: string
  title: string
  description?: string
  change?: ConfigurationChange
  /** What the rule is on chain. */
  contractData: ReactNode
}
