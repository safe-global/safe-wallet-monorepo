import { mockActivatingPolicy, mockActiveSpendingLimit, mockPendingPolicy } from '../../../../public/utils/policies'
import {
  mockAllowlistChangePending,
  mockBlockedSpendingLimit,
  mockPartiallyBlockedSpendingLimit,
  mockFailedAllowlist,
  mockFullySignedPendingAllowlist,
  mockPendingAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import { getPolicyStatusDetail } from '../policyStatusDetail'

describe('getPolicyStatusDetail', () => {
  it('should count the signatures while some are still missing', () => {
    expect(getPolicyStatusDetail(mockPendingAllowlist())).toBe('1 of 2 signatures')
  })

  it('should say the transaction is ready to execute once every signature is in', () => {
    expect(getPolicyStatusDetail(mockFullySignedPendingAllowlist())).toBe('Ready to execute')
  })

  it('should describe a pending spending limit the same way', () => {
    expect(getPolicyStatusDetail(mockPendingPolicy())).toBe('1 of 2 signatures')
  })

  it('should return nothing for an active or activating policy', () => {
    expect(getPolicyStatusDetail(mockActiveSpendingLimit())).toBeUndefined()
    expect(getPolicyStatusDetail(mockActivatingPolicy())).toBeUndefined()
  })

  it('should say a failed transaction changed nothing', () => {
    expect(getPolicyStatusDetail(mockFailedAllowlist())).toBe(
      'The transaction failed. Nothing changed on this account.',
    )
  })

  it('should say when a change waiting out the delay applies', () => {
    expect(getPolicyStatusDetail(mockAllowlistChangePending())).toMatch(/^Applies in (1 day|23 hours 5[89] minutes) · /)
  })

  it.each(['applied', 'cancelled'] as const)('should give a change that was %s no date to apply at', (closedAs) => {
    const policy = mockAllowlistChangePending()

    expect(
      getPolicyStatusDetail({ ...policy, scheduledChange: { ...policy.scheduledChange!, closedAs } }),
    ).toBeUndefined()
  })

  it('should, when the allowlist blocks every token of a spending limit, name them all', () => {
    expect(getPolicyStatusDetail(mockBlockedSpendingLimit())).toBe(
      'The recipient allowlist blocks every token of this spending limit: UNKNOWN.',
    )
  })

  it('should, when the allowlist blocks some tokens of a spending limit, name the blocked ones', () => {
    expect(getPolicyStatusDetail(mockPartiallyBlockedSpendingLimit())).toBe('The recipient allowlist blocks UNKNOWN.')
  })
})
