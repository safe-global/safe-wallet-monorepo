import { ContractStatus, Severity, StatusGroup } from '@safe-global/utils/features/safe-shield/types'
import type { ContractAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { getContractVerification } from './contractVerification'

const contract = fakerChecksummedAddress()

const analysisOf = (
  type: ContractStatus | 'FAILED',
  address = contract,
  severity = Severity.OK,
): ContractAnalysisResults => ({
  [address]: {
    name: 'Wrapped POL',
    [StatusGroup.CONTRACT_VERIFICATION]: [{ type, severity, title: '', description: '' }],
  } as ContractAnalysisResults[string],
})

describe('getContractVerification', () => {
  it('shows a verified contract as verified', () => {
    expect(getContractVerification([analysisOf(ContractStatus.VERIFIED), undefined, false], contract)).toEqual({
      kind: 'text',
      text: 'Verified',
      tone: 'success',
    })
  })

  it('tells an unverified contract apart from unavailable data', () => {
    expect(
      getContractVerification(
        [analysisOf(ContractStatus.NOT_VERIFIED, contract, Severity.INFO), undefined, false],
        contract,
      ),
    ).toEqual({ kind: 'text', text: 'Not verified', tone: 'warning' })
  })

  it('says a contract Safe{Wallet} has not seen yet is new, not unverified', () => {
    expect(
      getContractVerification(
        [analysisOf(ContractStatus.NOT_VERIFIED_BY_SAFE, contract, Severity.INFO), undefined, false],
        contract,
      ),
    ).toEqual({ kind: 'text', text: 'New to Safe{Wallet}', tone: 'muted' })
  })

  it('finds the contract whatever the address case', () => {
    const result = getContractVerification(
      [analysisOf(ContractStatus.VERIFIED, contract.toLowerCase()), undefined, false],
      contract,
    )

    expect(result).toMatchObject({ text: 'Verified' })
  })

  it.each([
    ['verification is unavailable', analysisOf(ContractStatus.VERIFICATION_UNAVAILABLE)],
    ['the check failed', analysisOf('FAILED', contract, Severity.WARN)],
    ['the contract is not in the result', analysisOf(ContractStatus.VERIFIED, fakerChecksummedAddress())],
  ])('is unavailable when %s', (_, analysis) => {
    expect(getContractVerification([analysis, undefined, false], contract)).toEqual({ kind: 'unavailable' })
  })

  it('is unavailable when the analysis errored', () => {
    expect(getContractVerification([undefined, new Error('failed'), false], contract)).toEqual({ kind: 'unavailable' })
  })

  it('is unavailable when the analysis did not run', () => {
    expect(getContractVerification(undefined, contract)).toEqual({ kind: 'unavailable' })
  })

  it('is loading while the analysis runs', () => {
    expect(getContractVerification([undefined, undefined, true], contract)).toEqual({ kind: 'loading' })
  })
})
