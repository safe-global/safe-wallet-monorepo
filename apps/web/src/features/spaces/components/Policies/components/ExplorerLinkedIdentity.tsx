import type { ReactElement } from 'react'
import { useChain } from '@/hooks/useChains'
import { getBlockExplorerLink } from '@/utils/chains'
import AccountIdentity from './AccountIdentity/AccountIdentity'

/** An address with a copy button, linked to its page on the block explorer once the chain is loaded. */
const ExplorerLinkedIdentity = ({ chainId, address }: { chainId: string; address: string }): ReactElement => {
  const chain = useChain(chainId)
  const href = chain ? getBlockExplorerLink(chain, address)?.href : undefined

  return <AccountIdentity address={address} href={href} showCopyButton />
}

export default ExplorerLinkedIdentity
