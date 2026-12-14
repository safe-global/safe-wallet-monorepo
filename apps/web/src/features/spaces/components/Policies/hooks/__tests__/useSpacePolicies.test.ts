import { act, renderHook } from '@testing-library/react'
import { faker } from '@faker-js/faker'
import { AbiCoder } from 'ethers'
import type {
  ActivePolicyDto,
  PendingGuardInstallationDto,
  PendingImmediateGuardPoliciesDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { FEATURES } from '@safe-global/utils/utils/chains'
import {
  getPolicyStatus,
  isAllowlistPolicy,
  isSpendingLimitPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { POLLING_INTERVAL } from '@/config/constants'
import { TxEvent, txDispatch } from '@/services/tx/txEvents'
import { chainBuilder } from '@/tests/builders/chains'
import { SPACE_REFRESH_OPTIONS } from '../../../../hooks/refreshOptions'
import {
  mockErc20TransferDto,
  mockGuardExitDto,
  mockNativeTransferDto,
  mockProposerDto,
  mockSpendingLimitDto,
} from '../../mocks/activePolicies'
import { mockPendingDto } from '../../mocks/pendingPolicies'
import {
  mockConfigurationRequest,
  mockExecutedTransaction,
  mockLinkedTransaction,
} from '../../mocks/configurationRequests'
import type { ConfigurationRequestDto } from '@/store/api/gateway/spacePolicies'
import { MOCK_SAFES, MOCK_TOKENS, mockActivatingPolicy } from '../../../../public/utils/policies'
import { getPendingTxId } from '../../utils/mapPendingPolicies'
import type { QueuedTxSignals } from '../useQueuedTxSignals'
import { PENDING_POLICY_TYPES, TABLE_POLICY_TYPES, useSpacePolicies } from '../useSpacePolicies'

const SPACE_ID = '11111111-1111-1111-1111-111111111111'

const mockUseCurrentSpaceId = jest.fn()
const mockPoliciesQuery = jest.fn()
const mockPendingQuery = jest.fn()
const mockRequestsQuery = jest.fn()
const mockUseActivatingPolicies = jest.fn()
const mockUseQueuedTxSignals = jest.fn()
let mockIsAuthenticated = true

const sepolia = chainBuilder()
  .with({
    chainId: MOCK_SAFES.grants.chainId,
    features: [FEATURES.POLICY_RECIPIENT_ALLOWLIST],
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18, logoUri: 'eth.png' },
  })
  .build()
const polygonWithoutAllowlist = chainBuilder().with({ chainId: MOCK_SAFES.payroll.chainId, features: [] }).build()
const mockChains = [sepolia, polygonWithoutAllowlist]

jest.mock('../../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => mockUseCurrentSpaceId(),
}))

jest.mock('@/store', () => ({
  useAppSelector: () => mockIsAuthenticated,
}))

jest.mock('@/store/authSlice', () => ({
  isAuthenticated: 'isAuthenticated',
}))

jest.mock('@/store/api/gateway/spacePolicies', () => ({
  useSpacePoliciesGetActivePoliciesV1Query: (...args: unknown[]) => mockPoliciesQuery(...args),
  useSpacePoliciesGetPendingPoliciesV1Query: (...args: unknown[]) => mockPendingQuery(...args),
  useSpacePoliciesGetConfigurationRequestsV1Query: (...args: unknown[]) => mockRequestsQuery(...args),
}))

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: mockChains }),
}))

jest.mock('../useActivatingPolicies', () => ({
  useActivatingPolicies: (...args: unknown[]) => mockUseActivatingPolicies(...args),
}))

jest.mock('../useQueuedTxSignals', () => ({
  useQueuedTxSignals: (...args: unknown[]) => mockUseQueuedTxSignals(...args),
}))

const NO_SIGNALS: QueuedTxSignals = {
  executed: new Set(),
  failed: new Set(),
  leftQueue: new Set(),
  confirmations: new Map(),
}

const mockQueuedGuardSetup = (
  status: PendingImmediateGuardPoliciesDto['status'],
): PendingImmediateGuardPoliciesDto & { kind: 'immediate-guard-policies' } => ({
  kind: 'immediate-guard-policies',
  status,
  safe: MOCK_SAFES.treasury,
  guard: faker.finance.ethereumAddress(),
  configurations: [
    {
      target: MOCK_TOKENS.usdc.address,
      selector: '0xa9059cbb',
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: AbiCoder.defaultAbiCoder().encode(
        ['tuple(address recipient, uint8 permission)[]'],
        [[[faker.finance.ethereumAddress(), 2]]],
      ),
    },
  ],
  transaction: {
    safeTxHash: faker.string.hexadecimal({ length: 64 }),
    nonce: 0,
    confirmations: status === 'ready' ? 2 : 1,
    confirmationsRequired: 2,
    proposedAt: 1_800_000_000,
    proposer: null,
  },
})

const ALLOWLIST_ID = `allowlist:${MOCK_SAFES.grants.chainId}:${MOCK_SAFES.grants.address.toLowerCase()}`

const mockQueuedEditRequest = (overrides: Partial<ConfigurationRequestDto> = {}): ConfigurationRequestDto =>
  mockConfigurationRequest({
    status: 'queued',
    safe: MOCK_SAFES.grants,
    guard: null,
    configurations: [
      {
        target: MOCK_TOKENS.usdc.address,
        selector: '0xa9059cbb',
        operation: 0,
        policy: faker.finance.ethereumAddress(),
        data: AbiCoder.defaultAbiCoder().encode(
          ['tuple(address recipient, uint8 permission)[]'],
          [[[faker.finance.ethereumAddress(), 2]]],
        ),
      },
    ],
    requestedAt: null,
    readyAt: null,
    expiresAt: null,
    transactions: { request: mockLinkedTransaction(), apply: [], cancel: [] },
    ...overrides,
  })

/** The rule an applied removal leaves on the Safe's own setGuard. */
const guardExitOnGrants = (): ActivePolicyDto => {
  const dto = mockGuardExitDto({ safe: MOCK_SAFES.grants })
  if (dto.enforcement.via !== 'guard') throw new Error('expected a guard policy')
  return {
    ...dto,
    enforcement: { ...dto.enforcement, access: { ...dto.enforcement.access, target: MOCK_SAFES.grants.address } },
  }
}

const idle = { currentData: undefined, isLoading: false, isFetching: false, isError: false, refetch: jest.fn() }

describe('PENDING_POLICY_TYPES', () => {
  it('should, when asking for pending changes, include allow so a removal is listed by the rules that let its guard come off', () => {
    expect(PENDING_POLICY_TYPES).toContain('allow')
  })
})

describe('useSpacePolicies', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockIsAuthenticated = true
    mockUseCurrentSpaceId.mockReturnValue(SPACE_ID)
    mockPoliciesQuery.mockReturnValue(idle)
    mockPendingQuery.mockReturnValue(idle)
    mockRequestsQuery.mockReturnValue(idle)
    mockUseActivatingPolicies.mockReturnValue({ activating: [], served: new Set() })
    mockUseQueuedTxSignals.mockReturnValue(NO_SIGNALS)
  })

  it('should, when signed in with a space, ask for the types the table renders', () => {
    renderHook(() => useSpacePolicies())

    expect(mockPoliciesQuery).toHaveBeenCalledWith(
      { spaceId: SPACE_ID, types: TABLE_POLICY_TYPES },
      { skip: false, ...SPACE_REFRESH_OPTIONS, pollingInterval: 0, skipPollingIfUnfocused: true },
    )
  })

  it('should, when signed out, skip the request', () => {
    mockIsAuthenticated = false

    renderHook(() => useSpacePolicies())

    expect(mockPoliciesQuery).toHaveBeenCalledWith(expect.anything(), {
      skip: true,
      ...SPACE_REFRESH_OPTIONS,
      pollingInterval: 0,
      skipPollingIfUnfocused: true,
    })
  })

  it('should, when there is no current space, skip the request', () => {
    mockUseCurrentSpaceId.mockReturnValue(null)

    renderHook(() => useSpacePolicies())

    expect(mockPoliciesQuery).toHaveBeenCalledWith(expect.anything(), {
      skip: true,
      ...SPACE_REFRESH_OPTIONS,
      pollingInterval: 0,
      skipPollingIfUnfocused: true,
    })
  })

  it('should, while the policies load, report loading with no rows', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, isLoading: true, isFetching: true })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.isLoading).toBe(true)
    expect(result.current.policies).toEqual([])
  })

  it('should, when the request fails, report the error and hand back the refetch', () => {
    const refetch = jest.fn()
    mockPoliciesQuery.mockReturnValue({ ...idle, isError: true, refetch })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.isError).toBe(true)
    result.current.refetch()
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('should, while retrying after a failure, report loading rather than an empty space', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, isFetching: true })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.isLoading).toBe(true)
    expect(result.current.isError).toBe(false)
  })

  it('should, while refreshing policies already on screen, not report loading', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockProposerDto()], isFetching: true })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.isLoading).toBe(false)
    expect(result.current.policies).toHaveLength(1)
  })

  it('should, when active policies carry their token metadata, render the token with it', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockSpendingLimitDto()] })

    const { result } = renderHook(() => useSpacePolicies())
    const [policy] = result.current.policies
    if (policy.type !== 'spending-limit') throw new Error('expected a spending limit')

    expect(result.current.isLoading).toBe(false)
    expect(policy.data.spenders[0].allowances[0].token).toEqual(MOCK_TOKENS.usdc)
  })

  it('should ask for the pending policies of the space, with the queued guard changes', () => {
    renderHook(() => useSpacePolicies())

    expect(mockPendingQuery).toHaveBeenCalledWith(
      { spaceId: SPACE_ID, types: PENDING_POLICY_TYPES, includeGuardInstallation: true },
      { skip: false, ...SPACE_REFRESH_OPTIONS, pollingInterval: 0, skipPollingIfUnfocused: true },
    )
  })

  it('should ask for the configuration requests of the space', () => {
    renderHook(() => useSpacePolicies())

    expect(mockRequestsQuery).toHaveBeenCalledWith(
      { spaceId: SPACE_ID },
      { skip: false, ...SPACE_REFRESH_OPTIONS, pollingInterval: 0, skipPollingIfUnfocused: true },
    )
  })

  it.each([
    [
      'is processing',
      () =>
        mockQueuedEditRequest({
          status: 'processing',
          transactions: { request: mockExecutedTransaction(), apply: [], cancel: [] },
        }),
    ],
    [
      'has all its signatures',
      () =>
        mockQueuedEditRequest({
          transactions: { request: mockLinkedTransaction({ confirmations: 2 }), apply: [], cancel: [] },
        }),
    ],
    [
      'has an apply with all its signatures',
      () =>
        mockConfigurationRequest({
          status: 'ready',
          transactions: {
            request: mockExecutedTransaction(),
            apply: [mockLinkedTransaction({ confirmations: 2 })],
            cancel: [],
          },
        }),
    ],
  ])('should, while a request %s, poll the requests and the pending policies', (_, request) => {
    mockRequestsQuery.mockReturnValue({ ...idle, currentData: [request()] })

    renderHook(() => useSpacePolicies())

    for (const query of [mockRequestsQuery, mockPendingQuery]) {
      expect(query).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ pollingInterval: POLLING_INTERVAL }),
      )
    }
  })

  it('should, while every request still needs signatures, not poll the requests', () => {
    mockRequestsQuery.mockReturnValue({ ...idle, currentData: [mockQueuedEditRequest()] })

    renderHook(() => useSpacePolicies())

    expect(mockRequestsQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ pollingInterval: 0 }),
    )
  })

  it('should, when the configuration requests fail, keep the active rows and report no error', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockSpendingLimitDto()] })
    mockRequestsQuery.mockReturnValue({ ...idle, isError: true })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.isError).toBe(false)
    expect(result.current.policies).toHaveLength(1)
  })

  it('should, while a queued change has all its signatures, poll for it leaving the queue', () => {
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [mockPendingDto({ confirmations: 2 })] })

    renderHook(() => useSpacePolicies())

    expect(mockPendingQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ pollingInterval: POLLING_INTERVAL, skipPollingIfUnfocused: true }),
    )
  })

  it('should, while every queued change still needs signatures, not poll', () => {
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [mockPendingDto({ confirmations: 1 })] })

    renderHook(() => useSpacePolicies())

    expect(mockPendingQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ pollingInterval: 0 }),
    )
  })

  it('should, when a Safe has an active limit and a queued change, return both rows', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockSpendingLimitDto()] })
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [mockPendingDto()] })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.policies.map((policy) => policy.status)).toEqual(['active', 'pending'])
  })

  it('should, when an executed change is not yet indexed, append its activating row', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockSpendingLimitDto()] })
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [mockPendingDto()] })
    mockUseActivatingPolicies.mockReturnValue({ activating: [mockActivatingPolicy()], served: new Set() })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.policies.map((policy) => policy.status)).toEqual(['active', 'pending', 'activating'])
  })

  it('should, when only a queued creation exists, still return a row', () => {
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [mockPendingDto()] })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.policies).toHaveLength(1)
  })

  it('should, when the pending request fails, keep the active rows and report no error', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockSpendingLimitDto()] })
    mockPendingQuery.mockReturnValue({ ...idle, isError: true })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.isError).toBe(false)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.policies).toHaveLength(1)
  })

  it('should, while pending rows load for the first time, show the active rows', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockSpendingLimitDto()] })
    mockPendingQuery.mockReturnValue({ ...idle, isLoading: true, isFetching: true })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.isLoading).toBe(false)
    expect(result.current.policies.map((policy) => policy.status)).toEqual(['active'])
  })

  it('should, while retrying the pending rows after a failure, keep the active rows on screen', () => {
    mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockSpendingLimitDto()] })
    mockPendingQuery.mockReturnValue({ ...idle, isFetching: true })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.isLoading).toBe(false)
    expect(result.current.policies).toHaveLength(1)
  })

  it('should hand the activating rows the space and whether the requests run', () => {
    mockIsAuthenticated = false

    renderHook(() => useSpacePolicies())

    expect(mockUseActivatingPolicies).toHaveBeenCalledWith(expect.anything(), expect.anything(), {
      refetch: expect.any(Function),
      resetKey: SPACE_ID,
      enabled: false,
      signals: NO_SIGNALS,
    })
  })

  it('should read the transaction signals of the queued rows of the space', () => {
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [mockPendingDto()] })

    renderHook(() => useSpacePolicies())

    expect(mockUseQueuedTxSignals).toHaveBeenLastCalledWith([expect.objectContaining({ status: 'pending' })], SPACE_ID)
  })

  it('should, while an executed change waits for CGW to serve it, poll both queries', () => {
    mockUseActivatingPolicies.mockReturnValue({ activating: [mockActivatingPolicy()], served: new Set() })

    renderHook(() => useSpacePolicies())

    expect(mockPoliciesQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ pollingInterval: POLLING_INTERVAL, skipPollingIfUnfocused: true }),
    )
    expect(mockPendingQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ pollingInterval: POLLING_INTERVAL, skipPollingIfUnfocused: true }),
    )
  })

  it('should, once no executed change waits any more, stop polling the active policies', () => {
    mockUseActivatingPolicies.mockReturnValue({ activating: [mockActivatingPolicy()], served: new Set() })
    const { rerender } = renderHook(() => useSpacePolicies())

    mockUseActivatingPolicies.mockReturnValue({ activating: [], served: new Set() })
    rerender()
    rerender()

    expect(mockPoliciesQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ pollingInterval: 0 }),
    )
  })

  it("should, when CGW's details of a queued transaction count more signatures than the pending policies, show that count", () => {
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [mockPendingDto({ confirmations: 1 })] })
    const { result: before } = renderHook(() => useSpacePolicies())
    const [queued] = before.current.policies
    if (queued.status !== 'pending') throw new Error('expected a queued row')
    mockUseQueuedTxSignals.mockReturnValue({ ...NO_SIGNALS, confirmations: new Map([[getPendingTxId(queued), 2]]) })

    const { result } = renderHook(() => useSpacePolicies())

    expect(result.current.policies).toEqual([expect.objectContaining({ confirmationsSubmitted: 2 })])
  })

  it('should, while rows are held, refetch the active policies, the pending policies and the requests', () => {
    const refetchActive = jest.fn()
    const refetchPending = jest.fn()
    const refetchRequests = jest.fn()
    mockPoliciesQuery.mockReturnValue({ ...idle, refetch: refetchActive })
    mockPendingQuery.mockReturnValue({ ...idle, refetch: refetchPending })
    mockRequestsQuery.mockReturnValue({ ...idle, refetch: refetchRequests })
    renderHook(() => useSpacePolicies())
    const [, , { refetch }] = mockUseActivatingPolicies.mock.lastCall

    refetch()

    expect(refetchActive).toHaveBeenCalledTimes(1)
    expect(refetchPending).toHaveBeenCalledTimes(1)
    expect(refetchRequests).toHaveBeenCalledTimes(1)
  })

  it('should, when a Safe transaction is proposed, refetch the requests', () => {
    const refetchRequests = jest.fn()
    mockRequestsQuery.mockReturnValue({ ...idle, currentData: [], refetch: refetchRequests })
    renderHook(() => useSpacePolicies())

    txDispatch(TxEvent.PROPOSED, { txId: 'multisig_0x1_0xabc', nonce: 1, chainId: '1', safeAddress: '0x1' })

    expect(refetchRequests).toHaveBeenCalled()
  })

  it('should, when a Safe transaction is proposed, refetch the pending rows', () => {
    const refetchPending = jest.fn()
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [], refetch: refetchPending })
    renderHook(() => useSpacePolicies())

    txDispatch(TxEvent.PROPOSED, { txId: 'multisig_0x1_0xabc', nonce: 1, chainId: '1', safeAddress: '0x1' })

    expect(refetchPending).toHaveBeenCalled()
  })

  it('should, when a signature is submitted onchain, refetch the pending rows', () => {
    const refetchPending = jest.fn()
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [], refetch: refetchPending })
    renderHook(() => useSpacePolicies())

    txDispatch(TxEvent.ONCHAIN_SIGNATURE_SUCCESS, { txId: 'multisig_0x1_0xabc', nonce: 1 })

    expect(refetchPending).toHaveBeenCalled()
  })

  it('should, when a transaction is executed from the page, refetch the pending rows', () => {
    const refetchPending = jest.fn()
    mockPendingQuery.mockReturnValue({ ...idle, currentData: [], refetch: refetchPending })
    renderHook(() => useSpacePolicies())

    txDispatch(TxEvent.PROCESSED, {
      txId: 'multisig_0x1_0xabc',
      nonce: 1,
      chainId: '1',
      safeAddress: '0x1',
      txHash: '0xhash',
    })

    expect(refetchPending).toHaveBeenCalled()
  })

  it('should, when a transaction is executed from the page, poll both queries until the indexer catches up', () => {
    renderHook(() => useSpacePolicies())

    act(() => {
      txDispatch(TxEvent.PROCESSED, {
        txId: 'multisig_0x1_0xabc',
        nonce: 1,
        chainId: '1',
        safeAddress: '0x1',
        txHash: '0xhash',
      })
    })

    expect(mockPoliciesQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ pollingInterval: POLLING_INTERVAL }),
    )
    expect(mockPendingQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ pollingInterval: POLLING_INTERVAL }),
    )
  })

  describe('allowlists', () => {
    it('should ask for the transfer policies and the allow rule that marks a removal, along with the other table types', () => {
      renderHook(() => useSpacePolicies())

      expect(mockPoliciesQuery).toHaveBeenCalledWith(
        { spaceId: SPACE_ID, types: ['spending-limit', 'proposer', 'erc20-transfer', 'native-transfer', 'allow'] },
        { skip: false, ...SPACE_REFRESH_OPTIONS, pollingInterval: 0, skipPollingIfUnfocused: true },
      )
    })

    it('should give the ETH entry the coin from the chain config', () => {
      mockPoliciesQuery.mockReturnValue({
        ...idle,
        currentData: [mockNativeTransferDto(undefined, { safe: MOCK_SAFES.grants })],
      })

      const { result } = renderHook(() => useSpacePolicies())
      const [policy] = result.current.policies.filter(isAllowlistPolicy)

      expect(policy.data.entries[0].token).toEqual({
        address: ZERO_ADDRESS,
        symbol: 'ETH',
        decimals: 18,
        logoUri: 'eth.png',
      })
    })

    it('should mark a spending limit with the tokens that the allowlist in force on its Safe leaves out', () => {
      mockPoliciesQuery.mockReturnValue({
        ...idle,
        currentData: [
          mockNativeTransferDto(undefined, { safe: MOCK_SAFES.grants }),
          mockSpendingLimitDto({ safe: MOCK_SAFES.grants }),
        ],
      })

      const { result } = renderHook(() => useSpacePolicies())
      const spendingLimit = result.current.policies.find(isSpendingLimitPolicy)

      expect(spendingLimit && getPolicyStatus(spendingLimit)).toBe('blocked')
      expect(spendingLimit?.status === 'active' && spendingLimit.allowlistBlock).toEqual({
        allowlistId: ALLOWLIST_ID,
        tokens: [MOCK_TOKENS.usdc],
        blocksAll: true,
      })
    })

    it('should name the ERC-20 entries with the token metadata of the active policies', () => {
      mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockErc20TransferDto({ safe: MOCK_SAFES.grants })] })

      const { result } = renderHook(() => useSpacePolicies())
      const [policy] = result.current.policies.filter(isAllowlistPolicy)

      expect(policy.data.entries[0].token).toEqual(MOCK_TOKENS.usdc)
    })

    it('should, while a guard setup is queued, return a pending allowlist row for the next owner to sign', () => {
      const setup = mockQueuedGuardSetup('in-signing')
      mockPendingQuery.mockReturnValue({ ...idle, currentData: [setup] })

      const { result } = renderHook(() => useSpacePolicies())

      expect(result.current.policies).toEqual([
        expect.objectContaining({
          type: 'allowlist',
          status: 'pending',
          operation: 'create',
          safeTxHash: setup.transaction.safeTxHash,
          confirmationsSubmitted: 1,
          confirmationsRequired: 2,
        }),
      ])
      expect(mockPendingQuery).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ pollingInterval: 0 }),
      )
    })

    it('should, while a queued guard setup has all its signatures, poll for it leaving the queue', () => {
      mockPendingQuery.mockReturnValue({ ...idle, currentData: [mockQueuedGuardSetup('ready')] })

      renderHook(() => useSpacePolicies())

      expect(mockPendingQuery).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ pollingInterval: POLLING_INTERVAL }),
      )
    })

    it('should, while a queued setup is also listed as the request CGW stores for it, show it on one row', () => {
      const setup = mockQueuedGuardSetup('in-signing')
      const stored = mockConfigurationRequest({
        kind: 'setup',
        status: 'queued',
        safe: setup.safe,
        guard: null,
        configurations: setup.configurations,
        requestedAt: null,
        readyAt: null,
        expiresAt: null,
        transactions: {
          request: mockLinkedTransaction({ safeTxHash: setup.transaction.safeTxHash }),
          apply: [],
          cancel: [],
        },
      })
      mockPendingQuery.mockReturnValue({ ...idle, currentData: [setup] })
      mockRequestsQuery.mockReturnValue({ ...idle, currentData: [stored] })

      const { result } = renderHook(() => useSpacePolicies())

      expect(result.current.policies).toEqual([
        expect.objectContaining({ id: setup.transaction.safeTxHash, status: 'pending', appliesOnExecution: true }),
      ])
    })

    it('should, when an edit of a live allowlist waits for signatures, show it on a row of its own after the rules in force', () => {
      mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockErc20TransferDto({ safe: MOCK_SAFES.grants })] })
      const request = mockQueuedEditRequest()
      mockRequestsQuery.mockReturnValue({ ...idle, currentData: [request] })

      const { result } = renderHook(() => useSpacePolicies())

      expect(result.current.policies).toEqual([
        expect.objectContaining({ id: ALLOWLIST_ID, status: 'active' }),
        expect.objectContaining({ id: request.safeTxHash, status: 'pending', operation: 'update' }),
      ])
      expect(result.current.policies[0]).not.toHaveProperty('scheduledChange')
    })

    it('should, while an executed edit is processed, show its held row in place of the row of the edit, beside the rules in force', () => {
      mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [mockErc20TransferDto({ safe: MOCK_SAFES.grants })] })
      mockRequestsQuery.mockReturnValue({ ...idle, currentData: [mockQueuedEditRequest()] })
      const { result: before } = renderHook(() => useSpacePolicies())
      const [live, edit] = before.current.policies
      const held = { ...edit, status: 'activating' }
      mockUseActivatingPolicies.mockReturnValue({ activating: [held], served: new Set() })

      const { result } = renderHook(() => useSpacePolicies())

      expect(result.current.policies).toEqual([live, held])
    })

    it("should, when CGW's details say a queued setup failed, show its row as failed", () => {
      const setup = mockQueuedGuardSetup('ready')
      mockPendingQuery.mockReturnValue({ ...idle, currentData: [setup] })
      const { result: before } = renderHook(() => useSpacePolicies())
      const [queued] = before.current.policies
      if (queued.status !== 'pending') throw new Error('expected a queued row')
      mockUseQueuedTxSignals.mockReturnValue({ ...NO_SIGNALS, failed: new Set([getPendingTxId(queued)]) })

      const { result } = renderHook(() => useSpacePolicies())

      expect(result.current.policies).toEqual([{ ...queued, status: 'failed' }])
    })

    it("should, when a queued transaction takes the guard off both slots, show it on the applied removal's row", () => {
      mockPoliciesQuery.mockReturnValue({ ...idle, currentData: [guardExitOnGrants()] })
      const guardRemoval: PendingGuardInstallationDto & { kind: 'guard-installation' } = {
        kind: 'guard-installation',
        status: 'ready',
        safe: MOCK_SAFES.grants,
        changes: [
          { kind: 'set-guard', from: faker.finance.ethereumAddress(), to: null },
          { kind: 'set-module-guard', from: faker.finance.ethereumAddress(), to: null },
        ],
        transaction: {
          safeTxHash: faker.string.hexadecimal({ length: 64 }),
          nonce: 4,
          confirmations: 2,
          confirmationsRequired: 2,
          proposedAt: 1_800_000_000,
          proposer: null,
        },
      }
      mockPendingQuery.mockReturnValue({ ...idle, currentData: [guardRemoval] })

      const { result } = renderHook(() => useSpacePolicies())

      expect(result.current.policies).toEqual([
        expect.objectContaining({
          id: `${ALLOWLIST_ID}:change`,
          type: 'allowlist',
          status: 'pending',
          step: 'remove-guard',
          safeTxHash: guardRemoval.transaction.safeTxHash,
        }),
      ])
      expect(mockPendingQuery).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ pollingInterval: POLLING_INTERVAL }),
      )
    })

    it('should drop allowlists on a chain without the allowlist feature', () => {
      mockPoliciesQuery.mockReturnValue({
        ...idle,
        currentData: [
          mockErc20TransferDto({ safe: MOCK_SAFES.grants }),
          mockErc20TransferDto({ safe: MOCK_SAFES.payroll }),
        ],
      })

      const { result } = renderHook(() => useSpacePolicies())

      expect(result.current.policies.map((policy) => policy.safe)).toEqual([MOCK_SAFES.grants])
    })
  })
})
