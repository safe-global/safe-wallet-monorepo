import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  SETUP_FALLBACK_HANDLER_LEAD,
  SETUP_FALLBACK_HANDLER_TAIL,
  SETUP_FALLBACK_HANDLER_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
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
    <StatusAlert
      tone="warning"
      title={SETUP_FALLBACK_HANDLER_TITLE}
      description={
        <span className="flex flex-col gap-1">
          <span>{SETUP_FALLBACK_HANDLER_LEAD}</span>
          <AccountIdentity address={fallbackHandler} href={href} showCopyButton />
          <span>{SETUP_FALLBACK_HANDLER_TAIL}</span>
        </span>
      }
      data-testid="setup-fallback-handler-warning"
    />
  )
}

export default SetupFallbackHandlerWarning
