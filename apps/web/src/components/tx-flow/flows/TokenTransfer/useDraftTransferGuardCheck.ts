import { useMemo } from 'react'
import { isAddress } from 'ethers'
import isEqual from 'lodash/isEqual'
import type { Balance } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import useAsync from '@safe-global/utils/hooks/useAsync'
import useDebounce from '@safe-global/utils/hooks/useDebounce'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { TokenTransferParams } from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import { useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { isPolicyGuardOnChain } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { useSafeShieldForDraftTx } from '@/features/safe-shield/public/hooks/useSafeShield'
import { createMultiTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'

// Each build reads the Safe's nonce, so the draft waits for a pause in typing
const DRAFT_DEBOUNCE_MS = 500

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
  const debouncedTransfers = useDebounce(transfers, DRAFT_DEBOUNCE_MS)
  const [draft] = useAsync(() => {
    if (!debouncedTransfers.length || (scope && !scope.sdk)) {
      return
    }
    return createMultiSendCallOnlyTx(debouncedTransfers, scope).then((tx) => ({ transfers: debouncedTransfers, tx }))
  }, [debouncedTransfers, scope])

  // A draft of earlier rows must not stand for the rows on screen while the new one waits for the pause
  useSafeShieldForDraftTx(draft && isEqual(draft.transfers, transfers) ? draft.tx : undefined)
}
