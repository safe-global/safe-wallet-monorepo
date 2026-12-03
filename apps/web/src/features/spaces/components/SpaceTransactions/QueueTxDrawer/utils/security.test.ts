import { Severity, StatusGroup, type ThreatAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { getSimulationCheck } from '../hooks/useDrawerSimulation'
import { getHypernativeCheck, getSecurityVerdict, type CheckState } from './security'

const threat = (severity: Severity): AsyncResult<ThreatAnalysisResults> => [
  {
    [StatusGroup.THREAT]: [{ severity, type: 'NO_THREAT', title: 'Threat', description: '' }],
  } as unknown as ThreatAnalysisResults,
  undefined,
  false,
]

describe('getSecurityVerdict', () => {
  // [Hypernative, simulation] → verdict. A check not shown is left out; an unavailable simulation counts as not run.
  it.each<[string, CheckState[], { state: string; label: string }]>([
    ['HN OK, simulation unavailable', ['passed', 'notRun'], { state: 'partial', label: '1 of 2 passed' }],
    ['HN OK, simulation passed', ['passed', 'passed'], { state: 'passed', label: '2 of 2 passed' }],
    ['HN info, simulation passed', ['info', 'passed'], { state: 'partial', label: '1 of 2 passed · info available' }],
    ['HN info alone', ['info'], { state: 'partial', label: '0 of 1 passed · info available' }],
    ['HN warning, simulation passed', ['issue', 'passed'], { state: 'issues', label: '1 issue' }],
    ['HN critical, simulation failed', ['issue', 'issue'], { state: 'issues', label: '2 issues' }],
    ['HN loading, simulation passed', ['checking', 'passed'], { state: 'checking', label: 'Checking…' }],
    ['HN issue while simulating', ['issue', 'checking'], { state: 'issues', label: '1 issue' }],
    ['HN not signed in, simulation not run', ['notRun', 'notRun'], { state: 'notRun', label: 'Not run yet' }],
    ['HN not shown, simulation passed', ['passed'], { state: 'passed', label: '1 of 1 passed' }],
    ['HN not shown, simulation unavailable', ['notRun'], { state: 'notRun', label: 'Not run yet' }],
    ['no checks', [], { state: 'notRun', label: 'Not run yet' }],
  ])('%s', (_, checks, verdict) => {
    expect(getSecurityVerdict(checks)).toEqual(verdict)
  })
})

describe('getHypernativeCheck', () => {
  it.each([
    [Severity.OK, 'passed'],
    [Severity.INFO, 'info'],
    [Severity.WARN, 'issue'],
    [Severity.CRITICAL, 'issue'],
    [Severity.ERROR, 'notRun'],
  ])('reads a %s result as %s', (severity, state) => {
    expect(getHypernativeCheck(threat(severity))).toBe(state)
  })

  it('is checking while the scan loads, and not run without a result or on an error', () => {
    expect(getHypernativeCheck([undefined, undefined, true])).toBe('checking')
    expect(getHypernativeCheck(undefined)).toBe('notRun')
    expect(getHypernativeCheck([undefined, new Error('down'), false])).toBe('notRun')
  })
})

describe('getSimulationCheck', () => {
  it('counts a simulation that cannot run here as not run', () => {
    expect(getSimulationCheck({ kind: 'unavailable', reason: 'Only signers can simulate' })).toBe('notRun')
  })

  it('reads the outcome of a run', () => {
    expect(getSimulationCheck({ kind: 'done', success: true, link: '' })).toBe('passed')
    expect(getSimulationCheck({ kind: 'done', success: false, link: '' })).toBe('issue')
    expect(getSimulationCheck({ kind: 'running' })).toBe('checking')
  })

  it('counts a simulation not run yet toward the total only', () => {
    expect(getSimulationCheck({ kind: 'ready' })).toBe('notRun')
    expect(getSimulationCheck({ kind: 'error', ownTenderly: false })).toBe('notRun')
  })
})
