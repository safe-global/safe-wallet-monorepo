import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import {
  getRemoveGuardFallbackHandlerDescription,
  REMOVE_GUARD_FALLBACK_HANDLER_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { isCustomFallbackHandler } from '@/features/policy-guard/public/services/fallbackHandlers'

const ReplacedFallbackHandlerWarning = (): ReactElement | null => {
  const scope = useSafeScope()
  const chainId = scope?.chainId
  const fallbackHandler = scope?.safe?.fallbackHandler?.value

  if (!chainId || !fallbackHandler || !isCustomFallbackHandler(chainId, fallbackHandler)) {
    return null
  }

  return (
    <StatusAlert
      tone="warning"
      title={REMOVE_GUARD_FALLBACK_HANDLER_TITLE}
      description={getRemoveGuardFallbackHandlerDescription(fallbackHandler)}
      data-testid="replaced-fallback-handler-warning"
    />
  )
}

export default ReplacedFallbackHandlerWarning
