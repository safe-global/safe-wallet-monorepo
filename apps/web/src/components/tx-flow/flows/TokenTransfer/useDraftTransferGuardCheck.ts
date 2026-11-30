import { useMemo } from 'react'
import { isAddress } from 'ethers'
import type { Balance } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { TokenTransferParams } from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import { useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { isPolicyGuardOnChain } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { useSafeShieldForDraftTx } from '@/features/safe-shield/public/hooks/useSafeShield'
import { createMultiTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'

export const useDraftTransferGuardCheck = (recipients: TokenTransferParams[], tokens: Balance[]): void => {
  const scope = useSafeScope()
  const { safe } = useSafeInfo()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  // Only a Safe behind the policy guard needs the draft, for Safe Shield to check it against the guard's rules.
  const isGuardCheckNeeded = isAllowlistEnabled && isPolicyGuardOnChain(safe.chainId, safe.guard?.value)
  const transfers = useMemo(
    () =>
      isGuardCheckNeeded
        ? createMultiTokenTransferParams(
            recipients.filter((recipient) => isAddress(recipient.recipient) && Number(recipient.amount) > 0),
            tokens,
          )
        : [],
    [isGuardCheckNeeded, recipients, tokens],
  )
  const [draftTx] = useAsync(() => {
    if (!transfers.length || (scope && !scope.sdk)) return
    return createMultiSendCallOnlyTx(transfers, scope)
  }, [transfers, scope])

  useSafeShieldForDraftTx(draftTx)
}
