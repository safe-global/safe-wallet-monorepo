import {
  Severity,
  StatusGroup,
  type ThreatAnalysisResult,
  type ThreatAnalysisResults,
} from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'

const isCritical = ({ severity }: ThreatAnalysisResult) => severity === Severity.CRITICAL

/** The threat analysis of a transaction that is bound to revert: only its critical findings still say something. */
export const keepCriticalThreats = ([
  results,
  ,
  isLoading,
]: AsyncResult<ThreatAnalysisResults>): AsyncResult<ThreatAnalysisResults> => {
  const { [StatusGroup.COMMON]: _failure, THREAT: threats = [], ...others } = results ?? {}
  const critical = threats.filter(isCritical)
  return [{ ...others, ...(critical.length > 0 && { THREAT: critical }) }, undefined, isLoading]
}
