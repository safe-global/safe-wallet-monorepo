import type { ReactElement } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import ReplacedFallbackHandlerWarningView from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ReplacedFallbackHandlerWarning'
import { isCustomFallbackHandler } from '@/features/policy-guard/public/services/fallbackHandlers'
import ExplorerLinkedIdentity from '../components/ExplorerLinkedIdentity'

const ReplacedFallbackHandlerWarning = (): ReactElement | null => {
  const scope = useSafeScope()
  const chainId = scope?.chainId
  const fallbackHandler = scope?.safe?.fallbackHandler?.value

  if (!chainId || !fallbackHandler || !isCustomFallbackHandler(chainId, fallbackHandler)) {
    return null
  }

  return (
    <ReplacedFallbackHandlerWarningView
      replacedBy="guardRemoval"
      identity={<ExplorerLinkedIdentity chainId={chainId} address={fallbackHandler} />}
    />
  )
}

export default ReplacedFallbackHandlerWarning
