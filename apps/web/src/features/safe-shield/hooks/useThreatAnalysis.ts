import {
  useThreatAnalysis as useThreatAnalysisUtils,
  useThreatAnalysisHypernative,
  useFinalizedThreatAnalysis,
} from '@safe-global/utils/features/safe-shield/hooks'
import { useSigner } from '@/hooks/wallets/useWallet'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { useContext, useMemo } from 'react'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import useSafeInfo from '@/hooks/useSafeInfo'
import type { SafeTransaction } from '@safe-global/types-kit'
import { useIsHypernativeEligible } from '@/features/hypernative/public/hooks/useIsHypernativeEligible'
import { useIsHypernativeFeature as useIsHypernativeFeatureEnabled } from '@/features/hypernative/public/hooks/useIsHypernativeFeature'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { useNestedTransaction } from '../components/useNestedTransaction'
import { useCurrentChain } from '@/hooks/useChains'
import type { ThreatAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import { useNestedThreatAnalysis } from './useNestedThreatAnalysis'
import { getSwapWithOtherActionsResult } from '../utils/swapWithOtherActions'
import { getUntrustedGasRefundResult } from '../utils/untrustedGasRefund'

export function useThreatAnalysis(
  overrideSafeTx?: SafeTransaction,
  hypernativeAuthToken?: string,
): AsyncResult<ThreatAnalysisResults> {
  const {
    safe: { chainId, version },
    safeAddress,
  } = useSafeInfo()
  const signer = useSigner()
  const web3ReadOnly = useWeb3ReadOnly()
  const { safeTx, safeMessage, safeMessageHash, txOrigin } = useContext(SafeTxContext)
  const walletAddress = signer?.address ?? ''
  const isHypernativeFeatureEnabled = useIsHypernativeFeatureEnabled()
  const { isHypernativeEligible, loading: eligibilityLoading } = useIsHypernativeEligible()

  // Hypernative analysis requires feature to be enabled AND eligibility
  const useHypernativeAnalysis = isHypernativeFeatureEnabled && isHypernativeEligible

  const chain = useCurrentChain()
  const txToAnalyze = overrideSafeTx || safeTx || safeMessage

  const safeTxToCheck = (txToAnalyze && 'data' in txToAnalyze ? txToAnalyze : undefined) as SafeTransaction | undefined
  const { isNested, isNestedLoading, nestedSafeInfo, nestedSafeTx } = useNestedTransaction(safeTxToCheck, chain)

  const mainTxProps = useMemo(
    () => ({
      safeAddress: safeAddress as `0x${string}`,
      chainId,
      data: txToAnalyze,
      walletAddress,
      origin: txOrigin,
      safeVersion: version || undefined,
    }),
    [safeAddress, chainId, txToAnalyze, walletAddress, txOrigin, version],
  )

  const blockaidThreatAnalysis = useThreatAnalysisUtils({
    ...mainTxProps,
    skip: useHypernativeAnalysis || eligibilityLoading,
  })

  const hypernativeThreatAnalysis = useThreatAnalysisHypernative({
    ...mainTxProps,
    authToken: hypernativeAuthToken,
    messageHash: safeMessageHash,
    skip: !useHypernativeAnalysis || !hypernativeAuthToken,
  })

  const threatAnalysis = useMemo((): AsyncResult<ThreatAnalysisResults> => {
    return useHypernativeAnalysis ? hypernativeThreatAnalysis : blockaidThreatAnalysis
  }, [useHypernativeAnalysis, hypernativeThreatAnalysis, blockaidThreatAnalysis])

  const nestedThreatAnalysis = useNestedThreatAnalysis(safeTxToCheck, hypernativeAuthToken)

  const combinedThreatAnalysis = useMemo((): AsyncResult<ThreatAnalysisResults> => {
    const [mainResult, mainError, mainLoading] = threatAnalysis
    const [nestedResult, nestedError, nestedLoading] = nestedThreatAnalysis

    if (eligibilityLoading) {
      return [undefined, undefined, true]
    }

    if (isNestedLoading) {
      return [mainResult, mainError, true]
    }

    if (!isNested) {
      return threatAnalysis
    }

    const combinedResult: ThreatAnalysisResults | undefined = mainResult
      ? {
          ...mainResult,
          THREAT: [...(mainResult.THREAT || []), ...(nestedResult?.THREAT || [])],
          CUSTOM_CHECKS: [...(mainResult.CUSTOM_CHECKS || []), ...(nestedResult?.CUSTOM_CHECKS || [])],
        }
      : nestedResult

    return [combinedResult, mainError || nestedError, mainLoading || nestedLoading]
  }, [threatAnalysis, nestedThreatAnalysis, isNested, isNestedLoading, eligibilityLoading])

  // A nested tx executes its setGuard on the nested Safe, so validate the guard against the nested
  // tx and Safe; otherwise the outer execTransaction hides the setGuard and the check is skipped.
  const guardCheckParams = isNested
    ? { safeTx: nestedSafeTx, safeAddress: nestedSafeInfo?.address.value, safeVersion: nestedSafeInfo?.version }
    : { safeTx: safeTxToCheck, safeAddress, safeVersion: version }

  const swapWithOtherActions = useMemo(
    () => getSwapWithOtherActionsResult(guardCheckParams.safeTx, chainId),
    [guardCheckParams.safeTx, chainId],
  )

  // Runs on the outer tx: it walks into nested Safe transactions itself
  const untrustedGasRefund = useMemo(() => getUntrustedGasRefundResult(safeTxToCheck), [safeTxToCheck])

  const threatWithLocalChecks = useMemo((): AsyncResult<ThreatAnalysisResults> => {
    const localFindings = [untrustedGasRefund, swapWithOtherActions].filter((finding) => finding !== undefined)
    if (localFindings.length === 0) {
      return combinedThreatAnalysis
    }
    const [result, error, loading] = combinedThreatAnalysis
    return [{ ...result, THREAT: [...localFindings, ...(result?.THREAT ?? [])] }, error, loading]
  }, [combinedThreatAnalysis, swapWithOtherActions, untrustedGasRefund])

  return useFinalizedThreatAnalysis(threatWithLocalChecks, { ...guardCheckParams, web3ReadOnly })
}
