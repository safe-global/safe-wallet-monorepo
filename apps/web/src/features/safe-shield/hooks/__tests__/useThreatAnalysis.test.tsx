import type { Mock } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { faker } from '@faker-js/faker'
import { Interface } from 'ethers'
import { useThreatAnalysis } from '../useThreatAnalysis'
import { Severity, StatusGroup, ThreatStatus } from '@safe-global/utils/features/safe-shield/types'
import type { SafeTransaction } from '@safe-global/types-kit'
import { Safe__factory } from '@safe-global/utils/types/contracts'
import type { HypernativeEligibility } from '@/features/hypernative/public/hooks/useIsHypernativeEligible'

vi.mock('@safe-global/utils/features/safe-shield/hooks', () => ({
  useThreatAnalysis: vi.fn(),
  useThreatAnalysisHypernative: vi.fn(),
  useThreatAnalysisHypernativeMessage: vi.fn(),
  // Identity passthrough — the guard check is covered by its own unit test; here we only assert
  // the threat-merging behaviour of the wrapper.
  useFinalizedThreatAnalysis: vi.fn((threat) => threat),
}))

vi.mock('../../components/useNestedTransaction', () => ({
  useNestedTransaction: vi.fn(),
}))

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: vi.fn(() => ({ chainId: '1' })),
}))

vi.mock('@/hooks/useSafeInfo', () => ({
  default: vi.fn(() => ({
    safe: { chainId: '1', version: '1.3.0' },
    safeAddress: '0x123',
  })),
}))

vi.mock('@/hooks/wallets/useWallet', () => ({
  useSigner: vi.fn(() => ({ address: '0xWallet' })),
}))

vi.mock('@safe-global/views/components/tx-flow/SafeTxContext', () => ({
  SafeTxContext: {
    _currentValue: {
      safeTx: undefined,
      safeMessage: undefined,
      safeMessageHash: undefined,
      txOrigin: undefined,
    },
  },
}))

const buildEligibility = (overrides: Partial<HypernativeEligibility> = {}): HypernativeEligibility => ({
  isHypernativeEligible: false,
  isHypernativeGuard: false,
  isAllowlistedSafe: false,
  loading: false,
  ...overrides,
})

const mockUseIsHypernativeEligible = vi.fn(() => buildEligibility())
const mockUseIsHypernativeFeatureEnabled = vi.fn(() => true)

vi.mock('@/features/hypernative/public/hooks/useIsHypernativeEligible', () => ({
  useIsHypernativeEligible: () => mockUseIsHypernativeEligible(),
}))
vi.mock('@/features/hypernative/public/hooks/useIsHypernativeFeature', () => ({
  useIsHypernativeFeature: () => mockUseIsHypernativeFeatureEnabled(),
}))

vi.mock('../useNestedThreatAnalysis', () => ({
  useNestedThreatAnalysis: vi.fn(),
}))

const mockUseThreatAnalysisUtils = (await import('@safe-global/utils/features/safe-shield/hooks'))
  .useThreatAnalysis as Mock
const mockUseThreatAnalysisHypernative = (await import('@safe-global/utils/features/safe-shield/hooks'))
  .useThreatAnalysisHypernative
const mockUseThreatAnalysisHypernativeMessage = (await import('@safe-global/utils/features/safe-shield/hooks'))
  .useThreatAnalysisHypernativeMessage
const mockUseNestedTransaction = (await import('../../components/useNestedTransaction')).useNestedTransaction as Mock
const mockUseNestedThreatAnalysis = (await import('../useNestedThreatAnalysis')).useNestedThreatAnalysis as Mock

const safeInterface = Safe__factory.createInterface()

const NESTED_SAFE_ADDRESS = '0x00000000000000000000000000000000000000aa'
const APPROVE_HASH = `0x${'a'.repeat(64)}`

const buildNestedSafeInfo = () => ({
  address: { value: NESTED_SAFE_ADDRESS },
  chainId: '1',
  version: '1.4.1',
})

const buildSafeTransaction = (data: string): SafeTransaction => ({
  addSignature: vi.fn(),
  encodedSignatures: vi.fn(),
  getSignature: vi.fn(),
  signatures: new Map(),
  data: {
    to: NESTED_SAFE_ADDRESS,
    value: '0',
    data,
    operation: 0,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: '0x0000000000000000000000000000000000000000',
    refundReceiver: '0x0000000000000000000000000000000000000000',
    nonce: 0,
  },
})

const encodeApproveHash = (hash: string): string => safeInterface.encodeFunctionData('approveHash', [hash])

const buildThreatResult = (severity: Severity) => [
  {
    [StatusGroup.THREAT]: [
      {
        severity,
        type: ThreatStatus.MALICIOUS,
        title: `${severity} threat detected`,
        description: 'Test threat',
      },
    ],
  },
  undefined,
  false,
]

describe('useThreatAnalysis - Nested Transaction Detection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: false }))
    ;(mockUseThreatAnalysisHypernative as Mock).mockReturnValue([undefined, undefined, false])
    vi.mocked(mockUseThreatAnalysisHypernativeMessage).mockReturnValue([undefined, undefined, false])
    mockUseNestedThreatAnalysis.mockReturnValue([undefined, undefined, false])
  })

  it('should return loading state while nested transaction data is being fetched', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))

    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: undefined,
      nestedSafeTx: undefined,
      isNested: false,
      isNestedLoading: true,
    })

    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))

    const { result } = renderHook(() => useThreatAnalysis(approveHashTx))

    await waitFor(() => {
      const [, , loading] = result.current
      expect(loading).toBe(true)
    })
  })

  it('should merge threats from nested approveHash transactions', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))
    const nestedSafeTx = buildSafeTransaction('0x1234')

    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: buildNestedSafeInfo(),
      nestedSafeTx,
      isNested: true,
      isNestedLoading: false,
    })

    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))
    mockUseNestedThreatAnalysis.mockReturnValue(buildThreatResult(Severity.CRITICAL))

    const { result } = renderHook(() => useThreatAnalysis(approveHashTx))

    await waitFor(
      () => {
        const [threatResult] = result.current
        expect(threatResult?.THREAT).toHaveLength(2)
        expect(threatResult?.THREAT?.[0].severity).toBe(Severity.OK)
        expect(threatResult?.THREAT?.[1].severity).toBe(Severity.CRITICAL)
      },
      { timeout: 3000 },
    )
  })

  it('should merge CUSTOM_CHECKS from nested approveHash transactions', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))
    const nestedSafeTx = buildSafeTransaction('0x1234')

    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: buildNestedSafeInfo(),
      nestedSafeTx,
      isNested: true,
      isNestedLoading: false,
    })

    const mainResult = [
      {
        [StatusGroup.THREAT]: [
          {
            severity: Severity.OK,
            type: ThreatStatus.NO_THREAT,
            title: 'No threats detected',
            description: 'Test threat',
          },
        ],
        [StatusGroup.CUSTOM_CHECKS]: [
          {
            severity: Severity.WARN,
            type: ThreatStatus.CUSTOM_CHECKS_FAILED,
            title: 'Main custom check',
            description: 'Main custom check warning',
          },
        ],
      },
      undefined,
      false,
    ]

    const nestedResult = [
      {
        [StatusGroup.THREAT]: [
          {
            severity: Severity.OK,
            type: ThreatStatus.NO_THREAT,
            title: 'No threats detected',
            description: 'Test threat',
          },
        ],
        [StatusGroup.CUSTOM_CHECKS]: [
          {
            severity: Severity.CRITICAL,
            type: ThreatStatus.CUSTOM_CHECKS_FAILED,
            title: 'Nested custom check',
            description: 'Nested custom check critical',
          },
        ],
      },
      undefined,
      false,
    ]

    mockUseThreatAnalysisUtils.mockReturnValue(mainResult)
    mockUseNestedThreatAnalysis.mockReturnValue(nestedResult)

    const { result } = renderHook(() => useThreatAnalysis(approveHashTx))

    await waitFor(
      () => {
        const [threatResult] = result.current
        expect(threatResult?.CUSTOM_CHECKS).toHaveLength(2)
        expect(threatResult?.CUSTOM_CHECKS?.[0].severity).toBe(Severity.WARN)
        expect(threatResult?.CUSTOM_CHECKS?.[0].title).toBe('Main custom check')
        expect(threatResult?.CUSTOM_CHECKS?.[1].severity).toBe(Severity.CRITICAL)
        expect(threatResult?.CUSTOM_CHECKS?.[1].title).toBe('Nested custom check')
      },
      { timeout: 3000 },
    )
  })

  it('should return only main threat when not nested', async () => {
    const regularTx = buildSafeTransaction('0x1234')

    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: undefined,
      nestedSafeTx: undefined,
      isNested: false,
      isNestedLoading: false,
    })

    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.WARN))

    const { result } = renderHook(() => useThreatAnalysis(regularTx))

    await waitFor(() => {
      const [threatResult] = result.current
      expect(threatResult?.THREAT).toHaveLength(1)
      expect(threatResult?.THREAT?.[0].severity).toBe(Severity.WARN)
    })
  })

  it('should handle both threats being OK', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))
    const nestedSafeTx = buildSafeTransaction('0x1234')

    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: buildNestedSafeInfo(),
      nestedSafeTx,
      isNested: true,
      isNestedLoading: false,
    })

    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))
    mockUseNestedThreatAnalysis.mockReturnValue(buildThreatResult(Severity.OK))

    const { result } = renderHook(() => useThreatAnalysis(approveHashTx))

    await waitFor(() => {
      const [threatResult] = result.current
      expect(threatResult?.THREAT).toHaveLength(2)
      expect(threatResult?.THREAT?.every((t) => t.severity === Severity.OK)).toBe(true)
    })
  })

  it('should preserve nested threat data when main result is undefined', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))
    const nestedSafeTx = buildSafeTransaction('0x1234')

    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: buildNestedSafeInfo(),
      nestedSafeTx,
      isNested: true,
      isNestedLoading: false,
    })

    mockUseThreatAnalysisUtils.mockReturnValue([undefined, new Error('API error'), false])
    mockUseNestedThreatAnalysis.mockReturnValue(buildThreatResult(Severity.CRITICAL))

    const { result } = renderHook(() => useThreatAnalysis(approveHashTx))

    await waitFor(() => {
      const [threatResult, error] = result.current
      expect(threatResult?.THREAT).toHaveLength(1)
      expect(threatResult?.THREAT?.[0].severity).toBe(Severity.CRITICAL)
      expect(error).toBeInstanceOf(Error)
    })
  })

  it('should use nested Safe address and version for nested threat analysis', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))
    const nestedSafeTx = buildSafeTransaction('0x1234')
    const nestedSafeInfo = buildNestedSafeInfo()

    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo,
      nestedSafeTx,
      isNested: true,
      isNestedLoading: false,
    })

    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))
    mockUseNestedThreatAnalysis.mockReturnValue(buildThreatResult(Severity.OK))

    renderHook(() => useThreatAnalysis(approveHashTx))

    await waitFor(() => {
      expect(mockUseNestedThreatAnalysis).toHaveBeenCalledWith(approveHashTx, undefined)
    })
  })
})

describe('useThreatAnalysis - Hypernative Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: false }))
    ;(mockUseThreatAnalysisHypernative as Mock).mockReturnValue([undefined, undefined, false])
    vi.mocked(mockUseThreatAnalysisHypernativeMessage).mockReturnValue([undefined, undefined, false])
    mockUseNestedThreatAnalysis.mockReturnValue([undefined, undefined, false])
    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: undefined,
      nestedSafeTx: undefined,
      isNested: false,
      isNestedLoading: false,
    })
  })

  it('should return loading state when Hypernative guard check is loading', async () => {
    const regularTx = buildSafeTransaction('0x1234')

    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ loading: true }))
    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))

    const { result } = renderHook(() => useThreatAnalysis(regularTx))

    await waitFor(() => {
      const [, , loading] = result.current
      expect(loading).toBe(true)
    })
  })

  it('should skip Blockaid analysis when Hypernative guard check is loading', async () => {
    const regularTx = buildSafeTransaction('0x1234')

    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ loading: true }))
    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))

    renderHook(() => useThreatAnalysis(regularTx))

    await waitFor(() => {
      // Blockaid should be skipped while guard check is loading to prevent unnecessary API calls
      expect(mockUseThreatAnalysisUtils).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: true,
        }),
      )
    })
  })

  it('should use Hypernative analysis when guard is enabled', async () => {
    const regularTx = buildSafeTransaction('0x1234')
    const authToken = 'test-auth-token'

    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: true }))
    ;(mockUseThreatAnalysisHypernative as Mock).mockReturnValue(buildThreatResult(Severity.CRITICAL))

    const { result } = renderHook(() => useThreatAnalysis(regularTx, authToken))

    await waitFor(() => {
      const [threatResult] = result.current
      expect(threatResult?.THREAT).toHaveLength(1)
      expect(threatResult?.THREAT?.[0].severity).toBe(Severity.CRITICAL)
    })

    expect(mockUseThreatAnalysisHypernative).toHaveBeenCalledWith(
      expect.objectContaining({
        authToken,
        skip: false,
      }),
    )
    expect(mockUseThreatAnalysisUtils).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: true,
      }),
    )
  })

  it('should skip both analyses when guard is enabled but no auth token provided', async () => {
    const regularTx = buildSafeTransaction('0x1234')

    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: true }))
    ;(mockUseThreatAnalysisHypernative as Mock).mockReturnValue([undefined, undefined, false])
    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.WARN))

    const { result } = renderHook(() => useThreatAnalysis(regularTx))

    await waitFor(() => {
      const [threatResult, , loading] = result.current
      expect(threatResult).toBeUndefined()
      expect(loading).toBe(false)
    })

    expect(mockUseThreatAnalysisHypernative).toHaveBeenCalledWith(
      expect.objectContaining({
        authToken: undefined,
        skip: true,
      }),
    )
    expect(mockUseThreatAnalysisUtils).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: true,
      }),
    )
  })

  it('should use Blockaid analysis when guard is disabled', async () => {
    const regularTx = buildSafeTransaction('0x1234')

    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: false }))
    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.WARN))

    const { result } = renderHook(() => useThreatAnalysis(regularTx))

    await waitFor(() => {
      const [threatResult] = result.current
      expect(threatResult?.THREAT).toHaveLength(1)
      expect(threatResult?.THREAT?.[0].severity).toBe(Severity.WARN)
    })

    expect(mockUseThreatAnalysisUtils).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: false,
      }),
    )
    expect(mockUseThreatAnalysisHypernative).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: true,
      }),
    )
  })

  it('should skip Blockaid analysis when guard is enabled (even if loading is false)', async () => {
    const regularTx = buildSafeTransaction('0x1234')
    const authToken = 'test-auth-token'

    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: true }))
    ;(mockUseThreatAnalysisHypernative as Mock).mockReturnValue(buildThreatResult(Severity.CRITICAL))

    renderHook(() => useThreatAnalysis(regularTx, authToken))

    await waitFor(() => {
      // Blockaid should be skipped when guard is enabled
      expect(mockUseThreatAnalysisUtils).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: true,
        }),
      )
    })
  })

  it('should pass auth token to nested threat analysis', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))
    const authToken = 'test-auth-token'

    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: buildNestedSafeInfo(),
      nestedSafeTx: buildSafeTransaction('0x1234'),
      isNested: true,
      isNestedLoading: false,
    })

    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))
    mockUseNestedThreatAnalysis.mockReturnValue(buildThreatResult(Severity.OK))

    renderHook(() => useThreatAnalysis(approveHashTx, authToken))

    await waitFor(() => {
      expect(mockUseNestedThreatAnalysis).toHaveBeenCalledWith(approveHashTx, authToken)
    })
  })

  it('should merge threats from nested transactions with Hypernative guard enabled', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))
    const authToken = 'test-auth-token'

    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: true }))
    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: buildNestedSafeInfo(),
      nestedSafeTx: buildSafeTransaction('0x1234'),
      isNested: true,
      isNestedLoading: false,
    })

    ;(mockUseThreatAnalysisHypernative as Mock).mockReturnValue(buildThreatResult(Severity.CRITICAL))
    mockUseNestedThreatAnalysis.mockReturnValue(buildThreatResult(Severity.WARN))

    const { result } = renderHook(() => useThreatAnalysis(approveHashTx, authToken))

    await waitFor(() => {
      const [threatResult] = result.current
      expect(threatResult?.THREAT).toHaveLength(2)
      expect(threatResult?.THREAT?.[0].severity).toBe(Severity.CRITICAL)
      expect(threatResult?.THREAT?.[1].severity).toBe(Severity.WARN)
    })
  })

  it('should handle loading state from nested analysis when guard is enabled', async () => {
    const approveHashTx = buildSafeTransaction(encodeApproveHash(APPROVE_HASH))
    const authToken = 'test-auth-token'

    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: true }))
    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: buildNestedSafeInfo(),
      nestedSafeTx: buildSafeTransaction('0x1234'),
      isNested: true,
      isNestedLoading: false,
    })

    ;(mockUseThreatAnalysisHypernative as Mock).mockReturnValue([undefined, undefined, true])
    mockUseNestedThreatAnalysis.mockReturnValue(buildThreatResult(Severity.OK))

    const { result } = renderHook(() => useThreatAnalysis(approveHashTx, authToken))

    await waitFor(() => {
      const [, , loading] = result.current
      expect(loading).toBe(true)
    })
  })
})

describe('useThreatAnalysis - Swap with other actions', () => {
  const settlementInterface = new Interface(['function setPreSignature(bytes orderUid, bool signed)'])
  const presignToUnknownContract = buildSafeTransaction(
    settlementInterface.encodeFunctionData('setPreSignature', [faker.string.hexadecimal({ length: 112 }), true]),
  )

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseIsHypernativeEligible.mockReturnValue(buildEligibility({ isHypernativeEligible: false }))
    ;(mockUseThreatAnalysisHypernative as Mock).mockReturnValue([undefined, undefined, false])
    mockUseNestedThreatAnalysis.mockReturnValue([undefined, undefined, false])
    mockUseNestedTransaction.mockReturnValue({
      nestedSafeInfo: undefined,
      nestedSafeTx: undefined,
      isNested: false,
      isNestedLoading: false,
    })
  })

  it('adds the finding to the threat results', async () => {
    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))

    const { result } = renderHook(() => useThreatAnalysis(presignToUnknownContract))

    await waitFor(() => {
      const [threatResult] = result.current
      expect(threatResult?.THREAT?.map(({ type }) => type)).toEqual([
        ThreatStatus.SWAP_WITH_OTHER_ACTIONS,
        ThreatStatus.MALICIOUS,
      ])
    })
  })

  it('reports the finding while the threat analysis has no result', async () => {
    mockUseThreatAnalysisUtils.mockReturnValue([undefined, undefined, true])

    const { result } = renderHook(() => useThreatAnalysis(presignToUnknownContract))

    await waitFor(() => {
      const [threatResult, , loading] = result.current
      expect(threatResult?.THREAT?.[0].type).toBe(ThreatStatus.SWAP_WITH_OTHER_ACTIONS)
      expect(loading).toBe(true)
    })
  })

  it('adds nothing for a transaction without a presignature', async () => {
    mockUseThreatAnalysisUtils.mockReturnValue(buildThreatResult(Severity.OK))

    const { result } = renderHook(() => useThreatAnalysis(buildSafeTransaction('0x1234')))

    await waitFor(() => {
      const [threatResult] = result.current
      expect(threatResult?.THREAT?.map(({ type }) => type)).toEqual([ThreatStatus.MALICIOUS])
    })
  })
})
