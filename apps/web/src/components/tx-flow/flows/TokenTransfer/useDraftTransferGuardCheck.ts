import { isAddress } from 'ethers'
import type { MetaTransactionData, SafeTransaction } from '@safe-global/types-kit'
import type { Balance } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import { useMemoDeepCompare } from '@safe-global/utils/features/safe-shield/hooks/util-hooks/useMemoDeepCompare'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import {
  TokenTransferType,
  type TokenTransferParams,
} from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { isPolicyGuardOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import { useModuleGuard } from '@/features/policy-guard/public/hooks/useModuleGuard'
import { useSafeShieldForDraftTx, type DraftTx } from '@/features/safe-shield/public/hooks/useSafeShield'
import { createMultiTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { Errors, logError } from '@/services/exceptions'

// The policy guard looks at the token and the recipient only, but refuses a native transfer of 0
const CHECKED_AMOUNT = '1'
// The policy guard ignores the nonce, and with a fixed one the draft is built without the RPC
const DRAFT_NONCE = 0

type TransferGuard = { address?: string; isLoading: boolean }

/** The policy guard that will check the transfer: a spending limit pays through a module, so only the module guard does. */
const useTransferGuard = (isSpendingLimit: boolean): TransferGuard => {
  const { safe } = useSafeInfo()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const isModuleGuardNeeded = isAllowlistEnabled && isSpendingLimit
  const { moduleGuard, error, isLoading } = useModuleGuard({ skip: !isModuleGuardNeeded })
  // An unreadable module guard is assumed to be the transaction guard, as the allowlist setup installs both
  const guardAddress = isSpendingLimit && !error ? moduleGuard : safe.guard?.value

  return {
    address: isAllowlistEnabled && isPolicyGuardOnChain(safe.chainId, guardAddress) ? guardAddress : undefined,
    isLoading: isModuleGuardNeeded && isLoading,
  }
}

type DraftBuild = { calls: MetaTransactionData[]; safeTx?: SafeTransaction }

/** The build of the calls, without a transaction when it failed; undefined until it ends. */
const useDraftBuild = (calls: MetaTransactionData[], isNeeded: boolean): DraftBuild | undefined => {
  const scope = useSafeScope()
  const safeSDK = useSafeSDK()
  const isSdkReady = scope ? !!scope.sdk : !!safeSDK

  const [build] = useAsync<DraftBuild>(() => {
    if (!isNeeded || !isSdkReady) {
      return
    }
    return createMultiSendCallOnlyTx(calls, scope, DRAFT_NONCE)
      .then((safeTx) => ({ calls, safeTx }))
      .catch((error) => {
        logError(Errors._103, error)
        return { calls }
      })
  }, [calls, isNeeded, isSdkReady, scope])

  // A build of earlier rows must not stand for the rows on screen
  return build?.calls === calls ? build : undefined
}

const toDraftTx = (
  calls: MetaTransactionData[],
  guard: TransferGuard,
  build: DraftBuild | undefined,
): DraftTx | undefined => {
  if (calls.length === 0) {
    return undefined
  }
  if (!guard.address || !build) {
    return { status: 'pending' }
  }
  return build.safeTx
    ? { status: 'built', safeTx: build.safeTx, guardAddress: guard.address }
    : { status: 'failed', calls }
}

/** Has Safe Shield check the transfers against the policy guard of the Safe, also before they have an amount. */
export const useDraftTransferGuardCheck = (
  recipients: TokenTransferParams[],
  tokens: Balance[],
  type: TokenTransferType,
): void => {
  const guard = useTransferGuard(type === TokenTransferType.spendingLimit && recipients.length === 1)
  const isGuardCheckNeeded = guard.address !== undefined || guard.isLoading
  const transfers = isGuardCheckNeeded
    ? createMultiTokenTransferParams(
        recipients
          .filter(({ recipient }) => isAddress(recipient))
          .map((recipient) => ({ ...recipient, amount: CHECKED_AMOUNT })),
        tokens,
      )
    : []
  const calls = useMemoDeepCompare(() => transfers, [transfers])
  const build = useDraftBuild(calls, guard.address !== undefined && calls.length > 0)

  useSafeShieldForDraftTx(toDraftTx(calls, guard, build))
}
