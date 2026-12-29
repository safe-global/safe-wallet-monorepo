import { isAddress } from 'ethers'
import type { Balance } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import { useMemoDeepCompare } from '@safe-global/utils/features/safe-shield/hooks/util-hooks/useMemoDeepCompare'
import useAsync from '@safe-global/utils/hooks/useAsync'
import useDebounce from '@safe-global/utils/hooks/useDebounce'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import {
  TokenTransferType,
  type TokenTransferParams,
} from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import { useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { isPolicyGuardOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import { useModuleGuard } from '@/features/policy-guard/public/hooks/useModuleGuard'
import { useSafeShieldForDraftTx } from '@/features/safe-shield/public/hooks/useSafeShield'
import { createMultiTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'

// Each build reads the Safe's nonce, so the draft waits for a pause in typing
const DRAFT_DEBOUNCE_MS = 500

// The policy guard looks at the token and the recipient only, but refuses a native transfer of 0
const CHECKED_AMOUNT = '1'

/** The policy guard that will check the transfer: a spending limit pays through a module, so only the module guard does. */
const useTransferGuard = (isSpendingLimit: boolean): string | undefined => {
  const { safe } = useSafeInfo()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const { moduleGuard, error } = useModuleGuard({ skip: !isAllowlistEnabled || !isSpendingLimit })
  // An unreadable module guard is assumed to be the transaction guard, as the allowlist setup installs both
  const guardAddress = isSpendingLimit && !error ? moduleGuard : safe.guard?.value

  return isAllowlistEnabled && isPolicyGuardOnChain(safe.chainId, guardAddress) ? guardAddress : undefined
}

export const useDraftTransferGuardCheck = (
  recipients: TokenTransferParams[],
  tokens: Balance[],
  type: TokenTransferType,
): void => {
  const scope = useSafeScope()
  const guardAddress = useTransferGuard(type === TokenTransferType.spendingLimit && recipients.length === 1)
  // Only a transfer behind the policy guard needs the draft, for Safe Shield to check it against the guard's rules.
  const isGuardCheckNeeded = guardAddress !== undefined
  const checkedTransfers = isGuardCheckNeeded
    ? createMultiTokenTransferParams(
        recipients
          .filter(({ recipient }) => isAddress(recipient))
          .map((recipient) => ({ ...recipient, amount: CHECKED_AMOUNT })),
        tokens,
      )
    : []
  const transfers = useMemoDeepCompare(() => checkedTransfers, [checkedTransfers])
  const debouncedTransfers = useDebounce(transfers, DRAFT_DEBOUNCE_MS)
  const [draft] = useAsync(() => {
    if (!debouncedTransfers.length || (scope && !scope.sdk)) {
      return
    }
    return createMultiSendCallOnlyTx(debouncedTransfers, scope).then((tx) => ({ transfers: debouncedTransfers, tx }))
  }, [debouncedTransfers, scope])

  // A draft of earlier rows must not stand for the rows on screen while the new one waits for the pause
  useSafeShieldForDraftTx(draft?.transfers === transfers ? draft.tx : undefined, guardAddress)
}
