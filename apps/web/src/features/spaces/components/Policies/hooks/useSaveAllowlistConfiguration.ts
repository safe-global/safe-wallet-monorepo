import { useCallback } from 'react'
import { backOff } from 'exponential-backoff'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SAVE_CONFIGURATION_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { getHttpStatusFromError } from '@safe-global/utils/services/exceptions/utils'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { useCurrentSpaceId } from '../../../public/hooks/useCurrentSpaceId'
import { Errors, logError } from '@/services/exceptions'
import { useAppDispatch } from '@/store'
import { usePoliciesCreateConfigurationRequestV1Mutation } from '@/store/api/gateway/spacePolicies'
import { showNotification } from '@/store/notificationsSlice'

export const SAVE_ATTEMPTS = 8
export const SAVE_RETRY_DELAY_MS = 2_000
export const SAVE_MAX_RETRY_DELAY_MS = 15_000

/** CGW rejects a request it cannot verify yet, until the indexers see the proposed or executed transaction. */
const INDEXER_LAG_CODES = ['TRANSACTION_UNKNOWN', 'ROOT_NOT_PENDING']

const isRetryable = (error: unknown): boolean => {
  const status = getHttpStatusFromError(error)
  if (status === undefined || status >= 500 || status === 429) {
    return true
  }
  if (status !== 422) {
    return false
  }
  const code = (error as { data?: { code?: unknown } }).data?.code
  return typeof code === 'string' && INDEXER_LAG_CODES.includes(code)
}

/** Saves the configurations of a signed request in CGW, which needs them stored before it can activate the policy later. */
export const useSaveAllowlistConfiguration = (): {
  save: (configurations: PolicyConfiguration[], safeTxHash: string) => Promise<boolean>
  fail: (error: unknown) => void
} => {
  const dispatch = useAppDispatch()
  const spaceId = useCurrentSpaceId()
  const scope = useSafeScope()
  const [createRequest] = usePoliciesCreateConfigurationRequestV1Mutation()

  const chainId = scope?.chainId
  const safeAddress = scope?.safeAddress

  const fail = useCallback(
    (error: unknown) => {
      logError(Errors._655, error)
      dispatch(showNotification({ variant: 'error', message: SAVE_CONFIGURATION_ERROR, groupKey: 'allowlist-save' }))
    },
    [dispatch],
  )

  const save = useCallback(
    async (configurations: PolicyConfiguration[], safeTxHash: string): Promise<boolean> => {
      try {
        if (!spaceId || !chainId || !safeAddress) {
          throw new Error('Missing save context')
        }
        await backOff(
          () =>
            createRequest({
              spaceId,
              chainId,
              safeAddress,
              createPolicyConfigurationRequestDto: { configurations, safeTxHash },
            }).unwrap(),
          {
            numOfAttempts: SAVE_ATTEMPTS,
            startingDelay: SAVE_RETRY_DELAY_MS,
            maxDelay: SAVE_MAX_RETRY_DELAY_MS,
            retry: isRetryable,
          },
        )
        return true
      } catch (e) {
        fail(e)
        return false
      }
    },
    [spaceId, chainId, safeAddress, createRequest, fail],
  )

  return { save, fail }
}
