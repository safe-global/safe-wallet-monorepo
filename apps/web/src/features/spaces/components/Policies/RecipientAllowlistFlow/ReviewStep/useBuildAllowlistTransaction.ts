import { useContext, useEffect, useMemo, useState } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import {
  GUARD_READ_ERROR,
  GUARD_UNAVAILABLE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { usePolicyGuard } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import type {
  AllowlistRule,
  AllowlistSetup,
  PolicyGuardState,
  PolicyGuardTarget,
} from '@/features/policy-guard/public/types'
import { hasPolicyGuardOnChain } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { useHasFeature } from '@/hooks/useChains'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { useHeldRequests } from '../../hooks/useHeldRequests'
import { buildAllowlistSetup } from './buildAllowlistSetup'

type BuiltAllowlist = AllowlistSetup & { guardState: PolicyGuardState }

/** The setup to send, or the error to show. Neither while an input is still loading. */
type PlannedSetup = { setup?: AllowlistSetup; error?: Error }

/** The guard state of the Safe. A new Safe transaction starts a new read, so the last state of this Safe is kept meanwhile. */
const useSettledGuardState = (target?: PolicyGuardTarget): { guardState?: PolicyGuardState; error?: Error } => {
  const { state, error } = usePolicyGuard(target)
  // Keyed by value, so that an equal state read again doesn't rebuild the transaction.
  const readKey = state ? JSON.stringify(state) : undefined
  const [settled, setSettled] = useState<{ target?: PolicyGuardTarget; key: string }>()
  if (readKey && (settled?.key !== readKey || settled?.target !== target)) {
    setSettled({ target, key: readKey })
  }
  const settledKey = settled && settled.target === target && (state || !error) ? settled.key : undefined
  const guardState = useMemo(
    () => (settledKey ? (JSON.parse(settledKey) as PolicyGuardState) : undefined),
    [settledKey],
  )
  return { guardState, error }
}

/** Returns the installed setup only once its tx is set, so the review and the CGW save always match it. With `baseline`, only the edit's changes. */
export const useBuildAllowlistTransaction = (
  rules: AllowlistRule[],
  baseline?: AllowlistRule[],
  baselineGuard?: string,
): Partial<BuiltAllowlist> => {
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const scope = useSafeScope()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const [built, setBuilt] = useState<BuiltAllowlist>()

  const chainId = scope?.chainId
  const safeAddress = scope?.safeAddress
  const sdk = scope?.sdk
  const currentFallbackHandler = scope?.safe?.fallbackHandler?.value
  const target = useMemo(() => (chainId && safeAddress ? { chainId, safeAddress } : undefined), [chainId, safeAddress])
  const { guardState, error: guardError } = useSettledGuardState(target)
  const isRequest = guardState?.status === 'known' || guardState?.status === 'partial'
  const { roots: heldRootsRead, error: heldRequestsError } = useHeldRequests(
    chainId,
    safeAddress,
    isRequest ? guardState.guardAddress : undefined,
  )

  const rulesKey = JSON.stringify(rules)
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed by value so an equal rules array doesn't rebuild
  // biome-ignore lint/plugin/unnecessaryDependencies: keyed by value so an equal rules array doesn't rebuild
  const stableRules = useMemo(() => rules, [rulesKey])
  const baselineKey = baseline ? JSON.stringify(baseline) : undefined
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed by value, as the rules are
  // biome-ignore lint/plugin/unnecessaryDependencies: keyed by value, as the rules are
  const rulesInForce = useMemo(() => baseline, [baselineKey])

  const planned = useMemo((): PlannedSetup => {
    if (!guardState) {
      if (chainId && !hasPolicyGuardOnChain(chainId)) {
        return { error: new Error(GUARD_UNAVAILABLE_ERROR) }
      }
      return guardError ? { error: new Error(GUARD_READ_ERROR, { cause: guardError }) } : {}
    }
    if (isRequest && heldRequestsError) {
      return { error: new Error(GUARD_READ_ERROR, { cause: heldRequestsError }) }
    }
    const heldRoots = isRequest ? heldRootsRead : []
    if (!isAllowlistEnabled || !sdk || !chainId || !safeAddress || !heldRoots) {
      return {}
    }

    try {
      return {
        setup: buildAllowlistSetup({
          chainId,
          safeAddress,
          guardState,
          rules: stableRules,
          edit: rulesInForce ? { rulesInForce, guardAddress: baselineGuard } : undefined,
          currentFallbackHandler,
          heldRoots,
        }),
      }
    } catch (e) {
      return { error: asError(e) }
    }
  }, [
    guardState,
    guardError,
    isRequest,
    heldRootsRead,
    heldRequestsError,
    isAllowlistEnabled,
    sdk,
    chainId,
    safeAddress,
    stableRules,
    rulesInForce,
    baselineGuard,
    currentFallbackHandler,
  ])

  // biome-ignore lint/correctness/useExhaustiveDependencies: `scope` is a new object on every Safe poll
  useEffect(() => {
    // The transaction only describes the inputs it was built from, so any change drops it and any old error.
    setBuilt(undefined)
    setSafeTx(undefined)
    setSafeTxError(planned.error)
    const { setup } = planned
    if (!setup || !guardState) {
      return
    }

    // A build that finishes after the inputs changed must not overwrite the newer one.
    let isStale = false
    createMultiSendCallOnlyTx(setup.txs, scope)
      .then((tx) => {
        if (isStale) {
          return
        }
        setSafeTx(tx)
        setBuilt({ ...setup, guardState })
      })
      .catch((e) => {
        if (!isStale) {
          setSafeTxError(asError(e))
        }
      })
    return () => {
      isStale = true
    }
  }, [planned, guardState, setSafeTx, setSafeTxError])

  return built ?? {}
}
