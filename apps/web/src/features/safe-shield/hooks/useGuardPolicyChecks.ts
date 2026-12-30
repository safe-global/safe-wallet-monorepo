import { useMemo } from 'react'
import chunk from 'lodash/chunk'
import type { JsonRpcProvider } from 'ethers'
import type { SafeTransaction } from '@safe-global/types-kit'
import useAsync from '@safe-global/utils/hooks/useAsync'
import useDebounce from '@safe-global/utils/hooks/useDebounce'
import { useMemoDeepCompare } from '@safe-global/utils/features/safe-shield/hooks/util-hooks/useMemoDeepCompare'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { FEATURES } from '@safe-global/utils/utils/chains'
import {
  decodeGuardCheckFailure,
  encodeGuardCheck,
  type GuardCheckResult,
  type GuardCheckTransaction,
} from '@safe-global/utils/services/policy-guard'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { getRpcErrorContext } from '@/hooks/wallets/rpcEndpointInfo'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useHasFeature } from '@/hooks/useChains'
import { logError } from '@/services/exceptions'
import { extractRevertData } from '@/utils/customErrorRegistry'
import { isRateLimitError } from '@/utils/transaction-errors'
import { isPolicyGuardOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import {
  toGuardedTransaction,
  type GuardedCall,
  type GuardedTransaction,
  type GuardedTransfer,
} from '../utils/toGuardedTransaction'

export type RefusedTransfer = GuardedTransfer & { refusal: GuardCheckResult }

export type GuardVerdict =
  | { status: 'allowed' }
  /**
   * `uncheckedTransfers` are the ones the guard could not be asked about.
   * `refusedOtherCalls` is only filled when no transfer is refused.
   */
  | {
      status: 'blocked'
      refusal: GuardCheckResult
      refusedTransfers: RefusedTransfer[]
      uncheckedTransfers: GuardedTransfer[]
      refusedOtherCalls: GuardedCall[]
    }
  | { status: 'failed' }

export type GuardPolicyCheck = {
  verdict?: GuardVerdict
  transfers: GuardedTransfer[]
  isPending: boolean
}

type Guard = { provider: JsonRpcProvider; safeAddress: string; address: string }

const DEBOUNCE_MS = 500
const MAX_PARALLEL_CHECKS = 10
const NOTHING_TO_CHECK: GuardPolicyCheck = { transfers: [], isPending: false }

/** The guard's refusal of the call, or undefined when it lets the call through. Throws when the guard can't be asked. */
const getRefusal = async (guard: Guard, call: GuardCheckTransaction): Promise<GuardCheckResult | undefined> => {
  try {
    await guard.provider.call({ from: guard.safeAddress, to: guard.address, data: encodeGuardCheck(call) })
  } catch (error) {
    const refusal = decodeGuardCheckFailure(extractRevertData(error))
    if (refusal.status === 'unknown') {
      throw error
    }
    return refusal
  }
}

const logCheckError = (error: unknown, provider: JsonRpcProvider) => {
  if (!isRateLimitError(error)) {
    logError(ErrorCodes._656, error, getRpcErrorContext(provider))
  }
}

type CallCheck<T extends GuardedCall> = { checked: T; refusal?: GuardCheckResult; error?: unknown }

const checkCall = async <T extends GuardedCall>(guard: Guard, checked: T): Promise<CallCheck<T>> => {
  try {
    return { checked, refusal: await getRefusal(guard, checked.call) }
  } catch (error) {
    return { checked, error }
  }
}

const checkCalls = async <T extends GuardedCall>(guard: Guard, calls: T[]) => {
  const checks: CallCheck<T>[] = []
  for (const batch of chunk(calls, MAX_PARALLEL_CHECKS)) {
    checks.push(...(await Promise.all(batch.map((call) => checkCall(guard, call)))))
  }

  const failed = checks.filter(({ error }) => error !== undefined)
  // One RPC outage fails many checks, so only the first error is logged
  if (failed.length > 0) {
    logCheckError(failed[0].error, guard.provider)
  }
  return {
    refused: checks.flatMap(({ checked, refusal }) => (refusal ? [{ ...checked, refusal }] : [])),
    unchecked: failed.map(({ checked }) => checked),
  }
}

const findRefusedCalls = async (guard: Guard, { transfers, otherCalls }: GuardedTransaction) => {
  const { refused, unchecked } = await checkCalls(guard, transfers)
  const areOtherCallsSuspect = transfers.length > 0 && refused.length === 0
  const others = areOtherCallsSuspect ? await checkCalls(guard, otherCalls) : undefined
  return { refusedTransfers: refused, uncheckedTransfers: unchecked, refusedOtherCalls: others?.refused ?? [] }
}

const getVerdict = async (guard: Guard, transaction: GuardedTransaction): Promise<GuardVerdict> => {
  try {
    const refusal = await getRefusal(guard, transaction.call)
    return refusal
      ? { status: 'blocked', refusal, ...(await findRefusedCalls(guard, transaction)) }
      : { status: 'allowed' }
  } catch (error) {
    logCheckError(error, guard.provider)
    return { status: 'failed' }
  }
}

const useCallableGuard = (guardAddress: string | undefined): Guard | undefined => {
  const { safeAddress, safe } = useSafeInfo()
  const provider = useWeb3ReadOnly()
  const isEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const address = isEnabled && isPolicyGuardOnChain(safe.chainId, guardAddress) ? guardAddress : undefined

  return useMemo(
    () => (address && safeAddress && provider ? { provider, safeAddress, address } : undefined),
    [address, safeAddress, provider],
  )
}

/**
 * Simulates the guard's checkTransaction with the Safe as caller. The verdict is always the one on the given transaction.
 * The Safe's transaction guard is asked unless another guard is given.
 * Without Safe Pro no transfers are returned or checked one by one, because the recipient check is locked.
 */
export const useGuardPolicyChecks = (
  safeTx: SafeTransaction | undefined,
  hasProFeatures: boolean,
  guardAddress?: string,
): GuardPolicyCheck => {
  const { safe } = useSafeInfo()
  const guard = useCallableGuard(guardAddress ?? safe.guard?.value)

  const isCheckNeeded = !!guard
  const transaction = useMemo(() => {
    if (!isCheckNeeded || !safeTx) {
      return undefined
    }
    const guarded = toGuardedTransaction(safe.chainId, safeTx)
    return hasProFeatures ? guarded : { ...guarded, transfers: [], otherCalls: [] }
  }, [isCheckNeeded, safe.chainId, safeTx, hasProFeatures])
  // The guard does not see the nonce, so a new nonce alone must not repeat the check
  const current = useMemoDeepCompare(() => transaction, [transaction])
  const settled = useDebounce(current, DEBOUNCE_MS)

  const [checked] = useAsync(() => {
    if (!guard || !settled) {
      return undefined
    }
    return getVerdict(guard, settled).then((verdict) => ({ transaction: settled, guard, verdict }))
  }, [guard, settled])

  if (!current) {
    return NOTHING_TO_CHECK
  }
  const isCurrent = checked?.transaction === current && checked.guard === guard
  const verdict = isCurrent ? checked.verdict : undefined
  return { verdict, transfers: current.transfers, isPending: !verdict }
}
