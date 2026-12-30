import { useCallback, useState } from 'react'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import useAsync from '@safe-global/utils/hooks/useAsync'
import useChainId from '@/hooks/useChainId'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { useIsRecoverySupported } from './useIsRecoverySupported'

type RecoveryModulesResult = {
  /** The addresses among `modules` that are recovery modules; undefined until they are read */
  recoveryModules?: string[]
  error?: Error
  refetch: () => void
}

const NO_MODULES: string[] = []

/** Tells which of the given modules of the current Safe are used for account recovery. */
export const useRecoveryModules = (modules: AddressInfo[]): RecoveryModulesResult => {
  const isSupported = useIsRecoverySupported()
  const chainId = useChainId()
  const provider = useWeb3ReadOnly()
  const [attempt, setAttempt] = useState(0)
  const refetch = useCallback(() => setAttempt((previous) => previous + 1), [])

  const hasCandidates = isSupported && modules.length > 0
  const modulesKey = modules.map(({ value }) => value).join()

  const [recoveryModules, error] = useAsync(
    () => {
      if (!hasCandidates || !provider) {
        return
      }
      return import('../../services/delay-modifier').then(({ getRecoveryModuleAddresses }) =>
        getRecoveryModuleAddresses(chainId, modules, provider),
      )
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by value: `modules` is a new array on every Safe poll
    [hasCandidates, chainId, modulesKey, provider, attempt],
  )

  return { recoveryModules: hasCandidates ? recoveryModules : NO_MODULES, error, refetch }
}
