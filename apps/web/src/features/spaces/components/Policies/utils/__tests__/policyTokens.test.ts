import { MOCK_TOKENS, mockActiveSpendingLimit } from '../../../../public/utils/policies'
import { mockActiveAllowlist } from '../../../../public/utils/allowlistPolicies'
import { getPolicyTokens } from '../policyTokens'

describe('getPolicyTokens', () => {
  it('should return each token of a spending limit once', () => {
    expect(getPolicyTokens(mockActiveSpendingLimit())).toEqual([MOCK_TOKENS.usdc, MOCK_TOKENS.usdt])
  })

  it('should return each token of an allowlist once, whatever the address casing', () => {
    const policy = mockActiveAllowlist()
    policy.data.entries.push({
      token: { ...MOCK_TOKENS.usdc, address: MOCK_TOKENS.usdc.address.toLowerCase() },
      recipients: [],
    })

    expect(getPolicyTokens(policy).map(({ symbol }) => symbol)).toEqual(['USDC', 'USDT'])
  })

  it('should, when an edit is the row of a change, return the tokens the allowlist has after it', () => {
    const live = mockActiveAllowlist()
    const edit = { ...live, data: { entries: live.data.entries.slice(0, 1), baseline: live.data.entries } }

    expect(getPolicyTokens(edit)).toEqual([MOCK_TOKENS.usdc])
  })

  it('should, when a removal is the row of a change, return the tokens it removes', () => {
    const live = mockActiveAllowlist()
    const removal = { ...live, data: { entries: [], baseline: live.data.entries } }

    expect(getPolicyTokens(removal)).toEqual([MOCK_TOKENS.usdc, MOCK_TOKENS.usdt])
  })
})
