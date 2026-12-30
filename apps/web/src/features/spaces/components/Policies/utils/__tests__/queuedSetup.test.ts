import { mockAllowlistPolicy, mockPendingAllowlist } from '../../../../public/utils/allowlistPolicies'
import { getQueuedSetup } from '../queuedSetup'

describe('getQueuedSetup', () => {
  it('returns the tokens of the allowlist that a queued setup creates', () => {
    const setup = mockPendingAllowlist({ operation: 'create' })

    expect(getQueuedSetup(setup, [])).toEqual({
      spendingLimitTokens: [],
      allowedTokens: mockAllowlistPolicy().data.entries.map(({ token }) => token.address),
    })
  })

  it.each(['update', 'remove'] as const)('returns nothing for a queued %s', (operation) => {
    expect(getQueuedSetup(mockPendingAllowlist({ operation }), [])).toBeUndefined()
  })
})
