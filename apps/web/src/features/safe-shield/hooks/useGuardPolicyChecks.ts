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
import { isPolicyGuardOnChain } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { toGuardedTransaction, type GuardedTransaction, type GuardedTransfer } from '../utils/toGuardedTransaction'

export type RefusedTransfer = GuardedTransfer & { refusal: GuardCheckResult }

export type GuardVerdict =
  | { status: 'allowed' }
  /** `refusedTransfers` is undefined when the transfers could not be checked one by one. */
  | { status: 'blocked'; refusal: GuardCheckResult; refusedTransfers?: RefusedTransfer[] }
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

const getRefusedTransfers = async (
  guard: Guard,
  transfers: GuardedTransfer[],
): Promise<RefusedTransfer[] | undefined> => {
  try {
    const refused: RefusedTransfer[] = []
    for (const batch of chunk(transfers, MAX_PARALLEL_CHECKS)) {
      const refusals = await Promise.all(batch.map(({ call }) => getRefusal(guard, call)))
      refused.push(
        ...batch.flatMap((transfer, index) => {
          const refusal = refusals[index]
          return refusal ? [{ ...transfer, refusal }] : []
        }),
      )
    }
    return refused
  } catch (error) {
    logCheckError(error, guard.provider)
    return undefined
  }
}

const getVerdict = async (guard: Guard, { call, transfers }: GuardedTransaction): Promise<GuardVerdict> => {
  try {
    const refusal = await getRefusal(guard, call)
    return refusal
      ? { status: 'blocked', refusal, refusedTransfers: await getRefusedTransfers(guard, transfers) }
      : { status: 'allowed' }
  } catch (error) {
    logCheckError(error, guard.provider)
    return { status: 'failed' }
  }
}

const useCallableGuard = (): Guard | undefined => {
  const { safeAddress, safe } = useSafeInfo()
  const provider = useWeb3ReadOnly()
  const isEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const guardAddress = safe.guard?.value
  const address = isEnabled && isPolicyGuardOnChain(safe.chainId, guardAddress) ? guardAddress : undefined

  return useMemo(
    () => (address && safeAddress && provider ? { provider, safeAddress, address } : undefined),
    [address, safeAddress, provider],
  )
}

/** Simulates the guard's checkTransaction with the Safe as caller. The verdict is always the one on the given transaction. */
export const useGuardPolicyChecks = (safeTx: SafeTransaction | undefined): GuardPolicyCheck => {
  const { safe } = useSafeInfo()
  const guard = useCallableGuard()

  const current = useMemoDeepCompare(
    () => (guard && safeTx ? toGuardedTransaction(safe.chainId, safeTx) : undefined),
    [!!guard, safe.chainId, safeTx?.data],
  )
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
