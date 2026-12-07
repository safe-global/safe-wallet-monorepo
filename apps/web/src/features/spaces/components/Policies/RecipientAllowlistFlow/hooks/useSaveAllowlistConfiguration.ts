import { useCallback } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope'
import { SAVE_CONFIGURATION_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { delay } from '@safe-global/utils/utils/helpers'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { Errors, logError } from '@/services/exceptions'
import { useAppDispatch } from '@/store'
import { usePoliciesCreateConfigurationRequestV1Mutation } from '@/store/api/gateway/spacePolicies'
import { showNotification } from '@/store/notificationsSlice'

/** A store backed by an executed transaction waits for the policy indexer to see it, so a 422 is retried. */
export const EXECUTED_SAVE_ATTEMPTS = 10
export const EXECUTED_SAVE_RETRY_DELAY_MS = 6_000

/** The Safe transaction that requests the configurations, which CGW reads the proof from. */
export type ConfigurationRequestTransaction = { safeTxHash: string; isExecuted: boolean }

const isUnprocessable = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'status' in error && error.status === 422

const postWithRetries = async (post: () => Promise<unknown>, attempts: number): Promise<void> => {
  for (let attempt = 1; ; attempt++) {
    try {
      await post()
      return
    } catch (e) {
      if (attempt >= attempts || !isUnprocessable(e)) throw e
      await delay(EXECUTED_SAVE_RETRY_DELAY_MS)
    }
  }
}

/** Saves the configurations of a signed request in CGW, which needs them stored before it can activate the policy later. */
export const useSaveAllowlistConfiguration = (): {
  save: (configurations: PolicyConfiguration[], transaction: ConfigurationRequestTransaction) => Promise<boolean>
} => {
  const dispatch = useAppDispatch()
  const spaceId = useCurrentSpaceId()
  const scope = useSafeScope()
  const [createRequest] = usePoliciesCreateConfigurationRequestV1Mutation()

  const chainId = scope?.chainId
  const safeAddress = scope?.safeAddress

  const save = useCallback(
    async (
      configurations: PolicyConfiguration[],
      { safeTxHash, isExecuted }: ConfigurationRequestTransaction,
    ): Promise<boolean> => {
      try {
        if (!spaceId || !chainId || !safeAddress) throw new Error('Missing save context')
        await postWithRetries(
          () =>
            createRequest({
              spaceId,
              chainId,
              safeAddress,
              createPolicyConfigurationRequestDto: { configurations, safeTxHash },
            }).unwrap(),
          isExecuted ? EXECUTED_SAVE_ATTEMPTS : 1,
        )
        return true
      } catch (e) {
        logError(Errors._655, e)
        dispatch(showNotification({ variant: 'error', message: SAVE_CONFIGURATION_ERROR, groupKey: 'allowlist-save' }))
        return false
      }
    },
    [spaceId, chainId, safeAddress, createRequest, dispatch],
  )

  return { save }
}
