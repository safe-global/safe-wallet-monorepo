import {
  MOCK_SAFES,
  MOCK_TOKENS,
  asActivePolicy,
  mockMultiSpenderPolicy,
  mockSpendingLimitPolicy,
} from '../../../../public/utils/policies'
import { mockAllowlistPolicy, mockPendingAllowlist } from '../../../../public/utils/allowlistPolicies'
import { getQueuedAllowlistTokens } from '../queuedAllowlistTokens'

const { data } = mockAllowlistPolicy()
const TOKENS = data.entries.map(({ token }) => token.address)

describe('getQueuedAllowlistTokens', () => {
  it('returns the tokens of a queued setup with the spending limit tokens of its own Safe', () => {
    const setup = mockPendingAllowlist({ operation: 'create', safe: MOCK_SAFES.treasury })
    const onSafe = asActivePolicy(mockSpendingLimitPolicy({ safe: MOCK_SAFES.treasury }))
    const onOtherSafe = asActivePolicy({ ...mockMultiSpenderPolicy(), safe: MOCK_SAFES.payroll })

    expect(getQueuedAllowlistTokens(setup, [onSafe, onOtherSafe])).toEqual({
      spendingLimitTokens: [MOCK_TOKENS.usdc, MOCK_TOKENS.usdt],
      allowedTokens: TOKENS,
      previousTokens: undefined,
    })
  })

  it('returns the tokens in force too for a queued edit', () => {
    const edit = mockPendingAllowlist({
      operation: 'update',
      data: { entries: data.entries.slice(0, 1), baseline: data.entries },
    })

    expect(getQueuedAllowlistTokens(edit, [])).toEqual({
      spendingLimitTokens: [],
      allowedTokens: TOKENS.slice(0, 1),
      previousTokens: TOKENS,
    })
  })

  it('returns nothing for a queued removal', () => {
    expect(getQueuedAllowlistTokens(mockPendingAllowlist({ operation: 'remove' }), [])).toBeUndefined()
  })

  it('returns nothing for the queued cancel of a setup', () => {
    const cancel = mockPendingAllowlist({ operation: 'create', step: 'cancel' })

    expect(getQueuedAllowlistTokens(cancel, [])).toBeUndefined()
  })
})
