import { useCallback, useState } from 'react'
import useAsync from '@safe-global/utils/hooks/useAsync'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { isOnlySpendingLimitEnabled } from '../../services/spendingLimitOnly'
import { useIsRecoverySupported } from './useIsRecoverySupported'

type RecoveryCheck = {
  /** Undefined until the modules of the Safe are read, and while skipped */
  hasRecovery?: boolean
  isError: boolean
  refetch: () => void
}

/** Tells whether account recovery is on for the current Safe, or for the Safe of the flow. */
export const useRecoveryCheck = ({ skip }: { skip: boolean }): RecoveryCheck => {
  const isSupported = useIsRecoverySupported()
  const provider = useWeb3ReadOnly()
  const { safe, safeLoaded } = useSafeInfo()
  const [attempt, setAttempt] = useState(0)
  const refetch = useCallback(() => setAttempt((previous) => previous + 1), [])

  const { chainId } = safe
  const modules = safe.modules ?? []
  const modulesKey = modules.map(({ value }) => value).join()
  const needsRead = !skip && isSupported && modules.length > 0 && !isOnlySpendingLimitEnabled(chainId, modules)

  const [isRecoveryModuleOn, error] = useAsync(
    () => {
      if (!needsRead || !provider) {
        return
      }
      return import('../../services/delay-modifier')
        .then(({ getRecoveryDelayModifiers }) => getRecoveryDelayModifiers(chainId, modules, provider))
        .then((delayModifiers) => delayModifiers.length > 0)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by value: `modules` is a new array on every Safe poll
    [needsRead, chainId, modulesKey, provider, attempt],
  )

  const hasRecovery = needsRead ? isRecoveryModuleOn : false
  return { hasRecovery: safeLoaded && !skip ? hasRecovery : undefined, isError: !!error, refetch }
}
