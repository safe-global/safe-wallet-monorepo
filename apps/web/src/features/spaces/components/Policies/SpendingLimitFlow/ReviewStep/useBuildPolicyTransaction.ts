import { FEATURES } from '@safe-global/utils/utils/chains'
import { useContext, useEffect, useMemo } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { DesiredAllowance } from '@/features/spending-limits/public/services/spendingLimitExecution'
import type { SpendingLimitState } from '@safe-global/views/features/spending-limits/types'
import { useCurrentChain, useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useExistingSpendingLimits } from '../ExistingSpendingLimitsProvider'
import { useIsEditMode } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import useSpendingLimitTokenOptions from '@/hooks/useSpendingLimitTokenOptions'
import { useExistingLimitTokens } from '../hooks/useExistingLimitTokens'
import type { SpendingLimitPolicyFormValues } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/types'
import {
  EXISTING_LIMITS_LOAD_ERROR,
  EXISTING_LIMIT_IN_POLICY_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants'
import { buildDesiredAllowances, findExistingAllowance } from './buildDesiredAllowances'

type BlockerInputs = {
  existingLimitsError: Error | undefined
  desiredError: Error | undefined
  desired: readonly DesiredAllowance[] | undefined
  existingLimits: readonly SpendingLimitState[] | undefined
  isEditMode: boolean
}

/** Why the policy cannot be built at all, as the error the review shows; `undefined` when nothing forbids it. */
const findBuildBlocker = ({
  existingLimitsError,
  desiredError,
  desired,
  existingLimits,
  isEditMode,
}: BlockerInputs): Error | undefined => {
  // Building blind over unknown limits could re-add a delegate or skip a reset, so a failed load is final.
  if (existingLimitsError) {
    return new Error(EXISTING_LIMITS_LOAD_ERROR, { cause: existingLimitsError })
  }
  if (desiredError) {
    return desiredError
  }
  // Only the create flow hides limits the Safe already has; an edit describes them, so they belong in it.
  if (!isEditMode && desired && existingLimits && findExistingAllowance(desired, existingLimits)) {
    return new Error(EXISTING_LIMIT_IN_POLICY_ERROR)
  }
  return undefined
}

/**
 * Builds the policy's multisend for the Safe picked in step 1 and hands it to `SafeTxProvider`, so the shared
 * Sign/Execute steps take over. It waits until the token options, the Safe, its existing limits and the feature
 * code are all known, rebuilds whenever one of them or the form changes, and drops a build a later run made stale.
 */
export const useBuildPolicyTransaction = (formValues: SpendingLimitPolicyFormValues | undefined): void => {
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const scope = useSafeScope()
  const { safe, safeLoaded } = useSafeInfo()
  const chain = useCurrentChain()
  const extraTokens = useExistingLimitTokens()
  const { options: tokens, isLoading: tokensLoading, isPopularLoading } = useSpendingLimitTokenOptions(extraTokens)
  const { limits: existingLimits, error: existingLimitsError } = useExistingSpendingLimits()
  const isSpendingLimitEnabled = useHasFeature(FEATURES.SPENDING_LIMIT) === true
  const isEditMode = useIsEditMode()

  const tokensReady = !tokensLoading && !isPopularLoading
  const desiredResult = useMemo(
    () => (formValues && tokensReady ? buildDesiredAllowances(formValues, tokens) : undefined),
    [formValues, tokens, tokensReady],
  )
  // A balance poll hands back new token objects and with them a new `desiredResult`. The builder reads only
  // values, so they are keyed by value: otherwise every poll would tear the transaction down and rebuild it.
  const desiredKey = desiredResult?.desired ? JSON.stringify(desiredResult.desired) : undefined
  // biome-ignore lint/correctness/useExhaustiveDependencies: suppressed before the move to Biome
  // biome-ignore lint/plugin/unnecessaryDependencies: suppressed before the move to Biome
  const desired = useMemo(() => desiredResult?.desired, [desiredKey])
  const desiredError = desiredResult?.error

  const blocker = useMemo(
    () => findBuildBlocker({ existingLimitsError, desiredError, desired, existingLimits, isEditMode }),
    [existingLimitsError, desiredError, desired, existingLimits, isEditMode],
  )

  const sdk = scope?.sdk
  const chainId = scope?.chainId
  const moduleCount = safe.modules?.length

  // biome-ignore lint/correctness/useExhaustiveDependencies: suppressed before the move to Biome
  useEffect(() => {
    // The transaction only ever describes the inputs it was built from, so any change to them invalidates it: it is
    // dropped here and only a finished build puts one back. Otherwise a stale one stays signable under a new summary.
    setSafeTx(undefined)
    setSafeTxError(blocker)
    if (
      blocker ||
      !desired ||
      !existingLimits ||
      !sdk ||
      !chainId ||
      !chain ||
      !isSpendingLimitEnabled ||
      !safeLoaded
    ) {
      return
    }

    // A build that finishes after the inputs changed must not overwrite the newer one.
    let isStale = false
    const build = isEditMode
      ? Promise.all([
          import('@/features/spending-limits/public/services/spendingLimitExecution'),
          import('@/features/spending-limits/public/services/spendingLimitEdit'),
        ]).then(([{ createSpendingLimitEditTx }, { buildSpendingLimitEdit }]) =>
          createSpendingLimitEditTx(
            buildSpendingLimitEdit(desired, existingLimits),
            existingLimits,
            chainId,
            safe.modules,
            safe.deployed,
            scope,
          ),
        )
      : import('@/features/spending-limits/public/services/spendingLimitExecution').then(({ createSpendingLimitsTx }) =>
          createSpendingLimitsTx(desired, existingLimits, chainId, chain, safe.modules, safe.deployed, scope),
        )

    build
      .then((tx) => {
        if (!isStale) {
          setSafeTx(tx)
        }
      })
      .catch((e) => {
        if (!isStale) {
          setSafeTxError(e)
        }
      })
    return () => {
      isStale = true
    }
    // `scope` and `safe` are new objects on every Safe poll; the build only depends on the SDK, the chain and the
    // module count, so those stand in for them.
  }, [
    blocker,
    desired,
    existingLimits,
    sdk,
    chainId,
    chain,
    isSpendingLimitEnabled,
    safeLoaded,
    moduleCount,
    safe.deployed,
    isEditMode,
    setSafeTx,
    setSafeTxError,
  ])
}
