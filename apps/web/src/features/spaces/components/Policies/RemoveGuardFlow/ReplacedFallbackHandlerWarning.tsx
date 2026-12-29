import type { ReactElement } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import ReplacedFallbackHandlerWarningView from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ReplacedFallbackHandlerWarning'
import EthHashInfo from '@/components/common/EthHashInfo'
import { isCustomFallbackHandler } from '@/features/policy-guard/public/services/fallbackHandlers'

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
      identity={
        <EthHashInfo
          address={fallbackHandler}
          chainId={chainId}
          showPrefix={false}
          showName={false}
          showCopyButton
          hasExplorer
          showAddressTooltip
          avatarSize={24}
        />
      }
    />
  )
}

export default ReplacedFallbackHandlerWarning
