import {
  CommonSharedStatus,
  Severity,
  StatusGroup,
  type ThreatAnalysisResult,
  type ThreatAnalysisResults,
} from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'

const isFinding = ({ severity, type }: ThreatAnalysisResult) =>
  severity !== Severity.OK && type !== CommonSharedStatus.FAILED

/** Drops what a transaction that is bound to revert makes meaningless: a pass, and a failed analysis, which the revert can cause. */
export const keepThreatFindings = ([
  results,
  ,
  isLoading,
]: AsyncResult<ThreatAnalysisResults>): AsyncResult<ThreatAnalysisResults> => {
  const { [StatusGroup.COMMON]: _failure, THREAT: threats = [], ...others } = results ?? {}
  const findings = threats.filter(isFinding)
  return [{ ...others, ...(findings.length > 0 && { THREAT: findings }) }, undefined, isLoading]
}
