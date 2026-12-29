import type { ReactElement } from 'react'
import SetupFallbackHandlerWarningView from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SetupFallbackHandlerWarning'
import { useChain } from '@/hooks/useChains'
import { getBlockExplorerLink } from '@/utils/chains'
import AccountIdentity from '../../components/AccountIdentity/AccountIdentity'

/** Warns that the first setup replaces a non-default fallback handler, with the handler linked to the explorer. */
const SetupFallbackHandlerWarning = ({
  chainId,
  fallbackHandler,
}: {
  chainId: string
  fallbackHandler: string
}): ReactElement => {
  const chain = useChain(chainId)
  const href = chain ? getBlockExplorerLink(chain, fallbackHandler)?.href : undefined

  return (
    <SetupFallbackHandlerWarningView
      identity={<AccountIdentity address={fallbackHandler} href={href} showCopyButton />}
    />
  )
}

export default SetupFallbackHandlerWarning
