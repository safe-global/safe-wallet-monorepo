import type { QueueTxSecurityVerdict } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import type { ThreatAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import { Severity } from '@safe-global/utils/features/safe-shield/types'
import { getPrimaryAnalysisResult } from '@safe-global/utils/features/safe-shield/utils/getPrimaryAnalysisResult'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { maybePlural } from '@safe-global/utils/utils/formatters'

/** Where a security check the drawer shows stands */
export type CheckState = 'passed' | 'info' | 'issue' | 'checking' | 'notRun'

const HN_STATES: Record<Severity, CheckState> = {
  [Severity.OK]: 'passed',
  [Severity.INFO]: 'info',
  [Severity.WARN]: 'issue',
  [Severity.CRITICAL]: 'issue',
  [Severity.ERROR]: 'notRun',
}

/** The Hypernative scan's state, grouped as features/hypernative/hooks/useHnAssessmentSeverity groups it */
export const getHypernativeCheck = (assessment: AsyncResult<ThreatAnalysisResults> | undefined): CheckState => {
  const [data, error, loading] = assessment ?? []
  if (error) {
    return 'notRun'
  }
  if (loading) {
    return 'checking'
  }
  if (!data) {
    return 'notRun'
  }
  const primary = getPrimaryAnalysisResult({ '0x': { THREAT: data.THREAT, CUSTOM_CHECKS: data.CUSTOM_CHECKS } })
  return primary ? HN_STATES[primary.severity] : 'notRun'
}

/** The Security header. Passed only when every check counted ran and passed; info and not run count against it */
export const getSecurityVerdict = (checks: CheckState[]): QueueTxSecurityVerdict => {
  const count = (state: CheckState) => checks.filter((check) => check === state).length
  const issues = count('issue')
  if (issues > 0) {
    return { state: 'issues', label: `${issues} issue${maybePlural(issues)}` }
  }
  if (count('checking') > 0) {
    return { state: 'checking', label: 'Checking…' }
  }
  const passed = count('passed')
  const info = count('info')
  if (passed === 0 && info === 0) {
    return { state: 'notRun', label: 'Not run yet' }
  }
  if (passed === checks.length) {
    return { state: 'passed', label: `${passed} of ${checks.length} passed` }
  }
  const label = `${passed} of ${checks.length} passed`
  return { state: 'partial', label: info > 0 ? `${label} · info available` : label }
}
