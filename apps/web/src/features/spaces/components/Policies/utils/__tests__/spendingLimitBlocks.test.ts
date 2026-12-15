import { faker } from '@faker-js/faker'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { Policy, PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import {
  MOCK_SAFES,
  MOCK_TOKENS,
  asActivePolicy,
  mockMultiSpenderPolicy,
  mockPendingPolicy,
  mockSpendingLimitPolicy,
  mockUnenforcedPolicy,
} from '../../../../public/utils/policies'
import {
  asAllowlistChangeRow,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistChangePending,
  mockAllowlistPolicy,
  mockPendingAllowlistEdit,
} from '../../../../public/utils/allowlistPolicies'
import { getAllowlistBlock, withAllowlistBlocks } from '../spendingLimitBlocks'

const ETH: PolicyTokenInfo = { address: ZERO_ADDRESS, symbol: 'ETH', decimals: 18, logoUri: null }

const blockOf = (policies: Policy[], id: string) => {
  const policy = withAllowlistBlocks(policies).find((candidate) => candidate.id === id)
  return policy?.type === 'spending-limit' && policy.status === 'active' ? policy.allowlistBlock : undefined
}

describe('getAllowlistBlock', () => {
  it('should, when the allowlist has every token of the spending limit, block nothing', () => {
    expect(getAllowlistBlock(mockSpendingLimitPolicy(), mockActiveAllowlist())).toBeUndefined()
  })

  it('should, when the allowlist leaves out some tokens, block only those, each once', () => {
    const allowlist = mockActiveAllowlist()

    expect(getAllowlistBlock(mockMultiSpenderPolicy(), allowlist)).toEqual({
      allowlistId: allowlist.id,
      tokens: [MOCK_TOKENS.unknown],
      blocksAll: false,
    })
  })

  it('should, when the allowlist leaves out every token, block all of them', () => {
    const allowlist = mockAllowlistPolicy({ data: { entries: [{ token: ETH, recipients: [] }] } })

    expect(getAllowlistBlock(mockSpendingLimitPolicy(), allowlist)).toEqual({
      allowlistId: allowlist.id,
      tokens: [MOCK_TOKENS.usdc, MOCK_TOKENS.usdt],
      blocksAll: true,
    })
  })

  it('should, when the allowlist names a token in another casing, not block it', () => {
    const allowlist = mockAllowlistPolicy({
      data: {
        entries: [
          { token: { ...MOCK_TOKENS.usdc, address: MOCK_TOKENS.usdc.address.toLowerCase() }, recipients: [] },
          { token: MOCK_TOKENS.usdt, recipients: [] },
        ],
      },
    })

    expect(getAllowlistBlock(mockSpendingLimitPolicy(), allowlist)).toBeUndefined()
  })

  it('should, when the guard is not in the module slot, block nothing, as spenders bypass the allowlist', () => {
    const allowlist = mockAllowlistPolicy({ spendingLimitsCovered: false, data: { entries: [] } })

    expect(getAllowlistBlock(mockSpendingLimitPolicy(), allowlist)).toBeUndefined()
  })

  it('should, when the Safe has no allowlist, block nothing', () => {
    expect(getAllowlistBlock(mockSpendingLimitPolicy(), undefined)).toBeUndefined()
  })
})

describe('withAllowlistBlocks', () => {
  it('should mark a spending limit with what the allowlist on its own Safe blocks', () => {
    const spendingLimit = asActivePolicy(mockMultiSpenderPolicy())
    const allowlist = mockActiveAllowlist()

    expect(blockOf([allowlist, spendingLimit], spendingLimit.id)).toEqual({
      allowlistId: allowlist.id,
      tokens: [MOCK_TOKENS.unknown],
      blocksAll: false,
    })
  })

  it('should, when the allowlist is on another Safe, leave the spending limit unmarked', () => {
    const spendingLimit = asActivePolicy(mockMultiSpenderPolicy())
    const allowlist = asActivePolicy(mockAllowlistPolicy({ safe: MOCK_SAFES.payroll }))

    expect(blockOf([allowlist, spendingLimit], spendingLimit.id)).toBeUndefined()
  })

  it('should, when the Safe has allowlists on two guards, read the one whose guard also checks module transactions', () => {
    const spendingLimit = asActivePolicy(mockMultiSpenderPolicy())
    const allowlist = mockActiveAllowlist()
    const transactionSlotOnly = {
      ...allowlist,
      id: 'transaction-slot-only',
      spendingLimitsCovered: false,
      data: { entries: [] },
      enforcement: { via: 'guard', guardAddress: faker.finance.ethereumAddress() },
    } satisfies Policy

    expect(blockOf([transactionSlotOnly, allowlist, spendingLimit], spendingLimit.id)).toEqual({
      allowlistId: allowlist.id,
      tokens: [MOCK_TOKENS.unknown],
      blocksAll: false,
    })
  })

  it('should read the rules in force, not an edit beside them that would leave a token out', () => {
    const spendingLimit = asActivePolicy(mockSpendingLimitPolicy())
    const allowlist = mockActiveAllowlist()
    const edit = asAllowlistChangeRow(allowlist, {
      ...mockAllowlistChangePending(),
      data: { entries: [{ token: MOCK_TOKENS.usdc, recipients: [] }], baseline: allowlist.data.entries },
    })

    expect(blockOf([edit, allowlist, spendingLimit], spendingLimit.id)).toBeUndefined()
  })

  it('should not read a queued edit as the rules in force', () => {
    const spendingLimit = asActivePolicy(mockSpendingLimitPolicy())

    expect(blockOf([mockPendingAllowlistEdit(), spendingLimit], spendingLimit.id)).toBeUndefined()
  })

  it('should, when an applied removal left no rule while the guard waits to come off, block every token', () => {
    const spendingLimit = asActivePolicy(mockSpendingLimitPolicy())
    const awaitingGuardRemoval = mockAllowlistAwaitingGuardRemoval()

    expect(blockOf([awaitingGuardRemoval, spendingLimit], spendingLimit.id)).toEqual({
      allowlistId: awaitingGuardRemoval.id,
      tokens: [MOCK_TOKENS.usdc, MOCK_TOKENS.usdt],
      blocksAll: true,
    })
  })

  it('should leave a queued or unenforced spending limit unmarked', () => {
    const allowlist = mockAllowlistPolicy({ data: { entries: [] } })
    const pending = mockPendingPolicy()
    const unenforced = asActivePolicy(mockUnenforcedPolicy())

    const marked = withAllowlistBlocks([asActivePolicy(allowlist), pending, unenforced])

    expect(marked).toEqual([asActivePolicy(allowlist), pending, unenforced])
  })
})
