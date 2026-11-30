import { renderHook } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import usePolicySearch from '../usePolicySearch'
import {
  MOCK_ADDRESSES,
  MOCK_SAFES,
  MOCK_TOKENS,
  asActivePolicy,
  mockPolicies,
  mockProposerPolicy,
  mockSpendingLimitPolicy,
} from '../../../../public/utils/policies'
import {
  asAllowlistChangeRow,
  mockAllowlistPolicy,
  mockPendingAllowlistUpdate,
} from '../../../../public/utils/allowlistPolicies'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'

const mockChains = [
  chainBuilder().with({ chainId: '1', chainName: 'Ethereum' }).build(),
  chainBuilder().with({ chainId: '137', chainName: 'Polygon' }).build(),
]

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: mockChains }),
  useChain: (chainId: string) => mockChains.find((chain) => chain.chainId === chainId),
}))

const mockResolveName = jest.fn()

jest.mock('@/hooks/useAllAddressBooks', () => ({
  useSafeNameResolver: () => mockResolveName,
}))

// The shared fixtures are mostly zeros, which reads as one address to a fuzzy matcher.
const SPENDER = '0x9a2C4e5F7b1D3a6E8c0B2d4F6a8C1e3B5d7F9a1C'
const PROPOSER = '0x4B6d8F1a3C5e7B9d2F4a6C8e0B1d3F5a7C9e2B4D'

const chainIdsOf = (policies: Policy[]) => policies.map((policy) => policy.safe.chainId)

describe('usePolicySearch', () => {
  beforeEach(() => {
    mockResolveName.mockReturnValue('')
  })

  it('should, when the query is empty, return every policy unchanged', () => {
    const policies = mockPolicies()

    const { result } = renderHook(() => usePolicySearch(policies, ''))

    expect(result.current.policies).toBe(policies)
    expect(result.current.matchedSpenderNames.size).toBe(0)
  })

  it('should, when the query is a rule name, return nothing: the type filter selects on the rule', () => {
    const { result } = renderHook(() => usePolicySearch(mockPolicies(), 'Proposer'))

    expect(result.current.policies).toHaveLength(0)
  })

  it('should, when the query is a rule summary, return nothing', () => {
    const { result } = renderHook(() => usePolicySearch(mockPolicies(), 'spender'))

    expect(result.current.policies).toHaveLength(0)
  })

  it('should, when the query is a Safe name in the address book, return the policies on that Safe', () => {
    mockResolveName.mockImplementation((address: string) => (address === MOCK_SAFES.grants.address ? 'Act3' : ''))

    const { result } = renderHook(() => usePolicySearch(mockPolicies(), 'Act3'))

    expect(result.current.policies.length).toBeGreaterThan(0)
    expect(result.current.policies.every((policy) => policy.safe.address === MOCK_SAFES.grants.address)).toBe(true)
  })

  it('should, when the query is a spender name in the address book, return the policy that grants it', () => {
    mockResolveName.mockImplementation((address: string) => (address === MOCK_ADDRESSES.alice ? 'Act1' : ''))

    const policies = [asActivePolicy(mockSpendingLimitPolicy()), asActivePolicy(mockProposerPolicy())]
    const { result } = renderHook(() => usePolicySearch(policies, 'Act1'))

    expect(result.current.policies).toHaveLength(1)
    expect(result.current.policies[0].type).toBe('spending-limit')
  })

  it('should, when the query hits a spender name, report that name for the policy', () => {
    mockResolveName.mockImplementation((address: string) => (address === MOCK_ADDRESSES.alice ? 'Act1' : ''))

    const policy = asActivePolicy(mockSpendingLimitPolicy())
    const { result } = renderHook(() => usePolicySearch([policy], 'Act1'))

    expect(result.current.matchedSpenderNames.get(policy.id)).toBe('Act1')
  })

  it('should, when the query hits the Safe name rather than a spender, report no spender name', () => {
    mockResolveName.mockImplementation((address: string) => (address === MOCK_SAFES.treasury.address ? 'Act3' : ''))

    const policy = asActivePolicy(mockSpendingLimitPolicy())
    const { result } = renderHook(() => usePolicySearch([policy], 'Act3'))

    expect(result.current.policies).toHaveLength(1)
    expect(result.current.matchedSpenderNames.size).toBe(0)
  })

  it('should, when the query is a proposer name in the address book, return the grant naming it', () => {
    mockResolveName.mockImplementation((address: string) => (address === MOCK_ADDRESSES.bob ? 'Act2' : ''))

    const policies = [asActivePolicy(mockSpendingLimitPolicy()), asActivePolicy(mockProposerPolicy())]
    const { result } = renderHook(() => usePolicySearch(policies, 'Act2'))

    expect(result.current.policies).toHaveLength(1)
    expect(result.current.policies[0].type).toBe('proposer')
  })

  it('should, when the query is the label CGW returns on a proposer grant, return that grant', () => {
    const policies = [asActivePolicy(mockSpendingLimitPolicy()), asActivePolicy(mockProposerPolicy())]

    const { result } = renderHook(() => usePolicySearch(policies, 'Bob'))

    expect(result.current.policies).toHaveLength(1)
    expect(result.current.policies[0].type).toBe('proposer')
  })

  it('should, when no address resolves to a name, not match every policy on the empty name', () => {
    const { result } = renderHook(() => usePolicySearch(mockPolicies(), 'Act3'))

    expect(result.current.policies).toHaveLength(0)
  })

  it('should, when the query is part of a Safe address, return the policies on that Safe', () => {
    const policies = [
      asActivePolicy(
        mockProposerPolicy({ safe: { address: '0x8675B754342754A30A2AeF474D114d8460bca19b', chainId: '1' } }),
      ),
      asActivePolicy(
        mockProposerPolicy({ safe: { address: '0x1F2504De05f5167650bE5B28c472601Be434b60A', chainId: '1' } }),
      ),
    ]

    const { result } = renderHook(() => usePolicySearch(policies, '0x1F2504De'))

    expect(result.current.policies).toHaveLength(1)
    expect(result.current.policies[0].safe.address).toBe('0x1F2504De05f5167650bE5B28c472601Be434b60A')
  })

  it('should, when the query is a spender address, return the policy that grants it', () => {
    const base = mockSpendingLimitPolicy()
    const spendingLimit = mockSpendingLimitPolicy({
      data: { spenders: [{ ...base.data.spenders[0], spender: SPENDER }] },
    })
    const policies = [asActivePolicy(spendingLimit), asActivePolicy(mockProposerPolicy())]

    const { result } = renderHook(() => usePolicySearch(policies, SPENDER))

    expect(result.current.policies).toHaveLength(1)
    expect(result.current.policies[0].type).toBe('spending-limit')
  })

  it('should, when the query is a proposer address, return the grant naming it', () => {
    const proposer = mockProposerPolicy({
      data: { proposers: [{ proposer: PROPOSER, delegatedBy: [] }] },
    })
    const policies = [asActivePolicy(mockSpendingLimitPolicy()), asActivePolicy(proposer)]

    const { result } = renderHook(() => usePolicySearch(policies, PROPOSER))

    expect(result.current.policies).toHaveLength(1)
    expect(result.current.policies[0].type).toBe('proposer')
  })

  it('should, when the query is a token symbol, return the spending limits on that token', () => {
    const { result } = renderHook(() => usePolicySearch(mockPolicies(), 'USDC'))

    expect(result.current.policies.length).toBeGreaterThan(0)
    expect(result.current.policies.every((policy) => policy.type === 'spending-limit')).toBe(true)
  })

  it('should, when the query is a network name, return the policies on that chain', () => {
    const { result } = renderHook(() => usePolicySearch(mockPolicies(), 'Polygon'))

    expect(result.current.policies.length).toBeGreaterThan(0)
    expect(new Set(chainIdsOf(result.current.policies))).toEqual(new Set(['137']))
  })

  it('should, when the query is a chain id, return the policies on that chain', () => {
    const policies = [
      asActivePolicy(
        mockSpendingLimitPolicy({
          id: 'a',
          safe: { address: '0x8675B754342754A30A2AeF474D114d8460bca19b', chainId: '1' },
        }),
      ),
      asActivePolicy(
        mockSpendingLimitPolicy({
          id: 'b',
          safe: { address: '0x8675B754342754A30A2AeF474D114d8460bca19b', chainId: '137' },
        }),
      ),
    ]

    const { result } = renderHook(() => usePolicySearch(policies, '137'))

    expect(chainIdsOf(result.current.policies)).toEqual(['137'])
  })

  it('should, when the query changes, return the matches for the new query', () => {
    const policies = mockPolicies()
    const { result, rerender } = renderHook(({ query }: { query: string }) => usePolicySearch(policies, query), {
      initialProps: { query: 'USDC' },
    })

    expect(result.current.policies.length).toBeGreaterThan(0)

    rerender({ query: 'zzzznothing' })

    expect(result.current.policies).toHaveLength(0)
  })

  it('should, when the query is the address of an allowlist recipient, return that allowlist', () => {
    const recipient = '0x7E3a9C1b5D2f4A6c8E0b1D3f5A7c9E2b4D6f8A1c'
    const allowlist = asActivePolicy(
      mockAllowlistPolicy({
        data: { entries: [{ token: MOCK_TOKENS.usdc, recipients: [{ account: recipient, permission: 'ALWAYS' }] }] },
      }),
    )
    const proposer = asActivePolicy(mockProposerPolicy())

    const { result } = renderHook(() => usePolicySearch([allowlist, proposer], recipient))

    expect(result.current.policies).toEqual([allowlist])
  })

  it('should, when the query is the address book name of an allowlist recipient, return that allowlist', () => {
    const recipient = '0x7E3a9C1b5D2f4A6c8E0b1D3f5A7c9E2b4D6f8A1c'
    mockResolveName.mockImplementation((address: string) => (address === recipient ? 'Payroll provider' : ''))
    const allowlist = asActivePolicy(
      mockAllowlistPolicy({
        data: { entries: [{ token: MOCK_TOKENS.usdc, recipients: [{ account: recipient, permission: 'ALWAYS' }] }] },
      }),
    )
    const proposer = asActivePolicy(mockProposerPolicy())

    const { result } = renderHook(() => usePolicySearch([allowlist, proposer], 'Payroll provider'))

    expect(result.current.policies).toEqual([allowlist])
  })

  it('should, when the query is a recipient that an edit removes, return the rules in force and the row of the edit', () => {
    const kept = '0x7E3a9C1b5D2f4A6c8E0b1D3f5A7c9E2b4D6f8A1c'
    const removed = '0x2C5e7A9b1D3f6E8a0C2b4D6f8A1c3E5b7D9f2A4e'
    const active = asActivePolicy(
      mockAllowlistPolicy({
        data: {
          entries: [
            {
              token: MOCK_TOKENS.usdc,
              recipients: [
                { account: kept, permission: 'ALWAYS' },
                { account: removed, permission: 'ALWAYS' },
              ],
            },
          ],
        },
      }),
    )
    const edit = asAllowlistChangeRow(active, {
      ...mockPendingAllowlistUpdate(),
      data: {
        entries: [{ token: MOCK_TOKENS.usdc, recipients: [{ account: kept, permission: 'ALWAYS' }] }],
        changes: {
          recipients: [{ address: kept }, { address: removed, change: 'removed' }],
          tokens: [MOCK_TOKENS.usdc],
        },
      },
    })
    const proposer = asActivePolicy(mockProposerPolicy())

    const { result } = renderHook(() => usePolicySearch([active, edit, proposer], removed))

    expect(result.current.policies).toEqual([active, edit])
  })
})
