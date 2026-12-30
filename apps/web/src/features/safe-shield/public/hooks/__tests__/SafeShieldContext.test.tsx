import type { Mock } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { SafeShieldProvider } from '../../components/SafeShieldProvider'
import {
  useSafeShield,
  useSafeShieldForAddressPoisoning,
  useSafeShieldForAnalysisOnlyTx,
  useSafeShieldForDraftTx,
  type DraftTx,
  useSafeShieldForTxData,
} from '../useSafeShield'
import type { GuardedTransfer } from '../../../utils/toGuardedTransaction'
import type { GuardPolicyCheck } from '../../../hooks/useGuardPolicyChecks'
import { RecipientStatus, Severity, StatusGroup, ThreatStatus } from '@safe-global/utils/features/safe-shield/types'
import {
  DeadlockAnalysisBuilder,
  DeadlockAnalysisResultBuilder,
} from '@safe-global/utils/features/safe-shield/builders'
import type { SafeTransaction } from '@safe-global/types-kit'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { safeSignatureBuilder, safeTxBuilder } from '@/tests/builders/safeTx'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import type { ReactNode } from 'react'
import { getAddress } from 'ethers'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { type SafeScope } from '@safe-global/views/components/tx-flow/safe-scope/types'

vi.mock('../../../hooks/useRecipientAnalysis', () => ({
  useRecipientAnalysis: vi.fn(() => undefined),
}))
vi.mock('../../../hooks/useCounterpartyAnalysis', () => ({
  useCounterpartyAnalysis: vi.fn(() => ({
    recipient: [undefined, undefined, false],
    contract: [undefined, undefined, false],
    deadlock: [undefined, undefined, false],
  })),
}))
vi.mock('../../../hooks/useThreatAnalysis', () => ({
  useThreatAnalysis: vi.fn(),
}))
vi.mock('../../../hooks/useRecipientAnalysisWithPoisoning', () => ({
  useRecipientAnalysisWithPoisoning: vi.fn(),
}))

const mockUseGuardPolicyChecks = vi.fn<(...args: [unknown, boolean, string?]) => GuardPolicyCheck>()
vi.mock('../../../hooks/useGuardPolicyChecks', () => ({
  useGuardPolicyChecks: (...args: [unknown, boolean, string?]) => mockUseGuardPolicyChecks(...args),
}))

vi.mock('../../../hooks/useTransferTokenSymbol', () => ({
  useTransferTokenSymbol: () => () => undefined,
}))

const mockUseSafeProAccess = vi.fn(() => ({ hasProFeatures: true, isLoading: false }))
vi.mock('@/features/spaces/public/hooks/useSafeProAccess', () => ({
  useSafeProAccess: () => mockUseSafeProAccess(),
}))
// Mock new dependencies for untrusted Safe check
vi.mock('@/hooks/useIsTrustedSafe', () => ({
  default: vi.fn(() => true), // Trusted by default to avoid triggering untrusted warning in existing tests
}))

vi.mock('@/hooks/useSafeInfo', () => ({
  default: vi.fn(() => ({
    safe: { chainId: '1', owners: [], threshold: 1 },
    safeAddress: '0x1234567890123456789012345678901234567890',
  })),
}))

vi.mock('@/features/myAccounts/public/hooks/useTrustSafe', () => ({
  useTrustSafe: vi.fn(() => ({ trustSafe: vi.fn() })),
}))

const mockSafeTxContextValue = {
  safeTx: undefined,
  setSafeTx: vi.fn(),
  setSafeMessage: vi.fn(),
  setSafeMessageHash: vi.fn(),
  safeMessageHash: undefined,
  safeMessage: undefined,
  setSafeTxError: vi.fn(),
  setNonce: vi.fn(),
  setNonceNeeded: vi.fn(),
  setSafeTxGas: vi.fn(),
  setTxOrigin: vi.fn(),
  isReadOnly: false,
  setFeeGasToken: vi.fn(),
}

const mockUseThreatAnalysis = (await import('../../../hooks/useThreatAnalysis')).useThreatAnalysis as Mock
const mockUseRecipientAnalysis = (await import('../../../hooks/useRecipientAnalysis')).useRecipientAnalysis
const mockUseCounterpartyAnalysis = (await import('../../../hooks/useCounterpartyAnalysis'))
  .useCounterpartyAnalysis as Mock
const mockUseRecipientAnalysisWithPoisoning = (await import('../../../hooks/useRecipientAnalysisWithPoisoning'))
  .useRecipientAnalysisWithPoisoning

const buildSafeTransaction = (data: string): SafeTransaction => ({
  addSignature: vi.fn(),
  encodedSignatures: vi.fn(),
  getSignature: vi.fn(),
  signatures: new Map(),
  data: {
    to: '0x00000000000000000000000000000000000000aa',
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

describe('SafeShieldContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(mockUseRecipientAnalysisWithPoisoning as Mock).mockImplementation((recipient: unknown) => recipient)
    mockUseGuardPolicyChecks.mockReturnValue({ transfers: [], isPending: false })
    mockUseSafeProAccess.mockReturnValue({ hasProFeatures: true, isLoading: false })
  })

  describe('policy guard check', () => {
    const moduleGuard = fakerChecksummedAddress()
    const recipient = fakerChecksummedAddress()
    const draftTx = buildSafeTransaction('0xa9059cbb')
    const builtDraft: DraftTx = { status: 'built', safeTx: draftTx, guardAddress: moduleGuard }
    const failedDraft: DraftTx = { status: 'failed', calls: [{ to: recipient, value: '1', data: '0x' }] }

    it('checks a draft with the guard that is registered with it, before a transaction is built', () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <SafeTxContext.Provider value={mockSafeTxContextValue}>
          <SafeShieldProvider>{children}</SafeShieldProvider>
        </SafeTxContext.Provider>
      )

      renderHook(() => useSafeShieldForDraftTx(builtDraft), { wrapper })

      expect(mockUseGuardPolicyChecks).toHaveBeenLastCalledWith(draftTx, true, moduleGuard)
    })

    it('keeps the recipient check loading while the draft is pending', () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <SafeTxContext.Provider value={mockSafeTxContextValue}>
          <SafeShieldProvider>{children}</SafeShieldProvider>
        </SafeTxContext.Provider>
      )

      const { result } = renderHook(
        () => {
          useSafeShieldForDraftTx({ status: 'pending' })
          return useSafeShield()
        },
        { wrapper },
      )

      expect(result.current.recipient[2]).toBe(true)
    })

    it.each([
      ['warns about its recipient', true, { [recipient]: expect.anything() }],
      ['adds nothing without Safe Pro', false, undefined],
    ])('when the draft could not be built, %s', (_label, hasProFeatures, expected) => {
      mockUseSafeProAccess.mockReturnValue({ hasProFeatures, isLoading: false })
      const wrapper = ({ children }: { children: ReactNode }) => (
        <SafeTxContext.Provider value={mockSafeTxContextValue}>
          <SafeShieldProvider>{children}</SafeShieldProvider>
        </SafeTxContext.Provider>
      )

      const { result } = renderHook(
        () => {
          useSafeShieldForDraftTx(failedDraft)
          return useSafeShield()
        },
        { wrapper },
      )

      expect(result.current.recipient).toEqual([expected, undefined, false])
    })

    it('checks the built transaction instead of the draft, with the transaction guard', () => {
      const builtTx = buildSafeTransaction('0x8d80ff0a')
      const wrapper = ({ children }: { children: ReactNode }) => (
        <SafeTxContext.Provider value={{ ...mockSafeTxContextValue, safeTx: builtTx }}>
          <SafeShieldProvider>{children}</SafeShieldProvider>
        </SafeTxContext.Provider>
      )

      renderHook(() => useSafeShieldForDraftTx(builtDraft), { wrapper })

      expect(mockUseGuardPolicyChecks).toHaveBeenLastCalledWith(builtTx, true, undefined)
    })

    it('clears the draft when the flow drops it', () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <SafeTxContext.Provider value={mockSafeTxContextValue}>
          <SafeShieldProvider>{children}</SafeShieldProvider>
        </SafeTxContext.Provider>
      )

      const { rerender } = renderHook(({ tx }) => useSafeShieldForDraftTx(tx), {
        wrapper,
        initialProps: { tx: builtDraft as DraftTx | undefined },
      })
      rerender({ tx: undefined })

      expect(mockUseGuardPolicyChecks).toHaveBeenLastCalledWith(undefined, true, undefined)
    })
  })

  describe('policy guard check of a registered transaction', () => {
    const REFUSED: GuardPolicyCheck = {
      verdict: { status: 'blocked', refusal: { status: 'no-policy' }, refusedTransfers: [], uncheckedTransfers: [] },
      transfers: [],
      isPending: false,
    }
    const NOT_CHECKED: GuardPolicyCheck = { transfers: [], isPending: false }
    const registeredTx = buildSafeTransaction('0x8d80ff0a')
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    beforeEach(() => {
      mockUseGuardPolicyChecks.mockImplementation((tx) => (tx ? REFUSED : NOT_CHECKED))
    })

    it('blocks a transaction that the guard refuses', () => {
      const { result } = renderHook(
        () => {
          useSafeShieldForTxData(registeredTx)
          return useSafeShield()
        },
        { wrapper },
      )

      expect(result.current.isBlockedByPolicyGuard).toBe(true)
    })

    it.each(['allowed', 'failed'] as const)('does not block a transaction whose guard check is %s', (status) => {
      mockUseGuardPolicyChecks.mockReturnValue({ verdict: { status }, transfers: [], isPending: false })

      const { result } = renderHook(
        () => {
          useSafeShieldForTxData(registeredTx)
          return useSafeShield()
        },
        { wrapper },
      )

      expect(result.current.isBlockedByPolicyGuard).toBe(false)
    })

    it('never asks the guard about an analysis-only transaction', () => {
      const { result } = renderHook(
        () => {
          useSafeShieldForAnalysisOnlyTx(registeredTx)
          return useSafeShield()
        },
        { wrapper },
      )

      expect(mockUseGuardPolicyChecks.mock.calls.map(([tx]) => tx)).not.toContain(registeredTx)
      expect(result.current.isBlockedByPolicyGuard).toBe(false)
    })

    it('runs the threat and counterparty analyses on an analysis-only transaction', () => {
      const { result } = renderHook(
        () => {
          useSafeShieldForAnalysisOnlyTx(registeredTx)
          return useSafeShield()
        },
        { wrapper },
      )

      expect(result.current.safeTx).toBe(registeredTx)
      expect(mockUseThreatAnalysis.mock.lastCall?.[0]).toBe(registeredTx)
      expect(mockUseCounterpartyAnalysis).toHaveBeenLastCalledWith(registeredTx, true)
    })

    it('asks the guard about the draft again once the analysis-only transaction is gone', () => {
      const guardAddress = fakerChecksummedAddress()
      const draftTx = buildSafeTransaction('0xa9059cbb')
      const { rerender } = renderHook(
        ({ tx }) => {
          useSafeShieldForDraftTx({ status: 'built', safeTx: draftTx, guardAddress })
          useSafeShieldForAnalysisOnlyTx(tx)
        },
        { wrapper, initialProps: { tx: registeredTx as SafeTransaction | undefined } },
      )

      rerender({ tx: undefined })

      expect(mockUseGuardPolicyChecks).toHaveBeenLastCalledWith(draftTx, true, guardAddress)
    })
  })

  describe('recipient allowlist results', () => {
    const recipient = getAddress(buildSafeTransaction('0x').data.to)
    const transfer: GuardedTransfer = {
      recipient,
      method: 'native',
      call: { to: recipient, value: '1', data: '0x', operation: 0 },
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    it('adds the result on the allowlist to the recipient analysis', () => {
      mockUseGuardPolicyChecks.mockReturnValue({
        verdict: { status: 'allowed' },
        transfers: [transfer],
        isPending: false,
      })

      const { result } = renderHook(() => useSafeShield(), { wrapper })

      expect(result.current.recipient[0]?.[recipient][StatusGroup.RECIPIENT_ALLOWLIST]).toEqual([
        expect.objectContaining({ type: RecipientStatus.ON_ALLOWLIST }),
      ])
    })

    it('keeps the recipient analysis loading while the allowlist is checked', () => {
      mockUseGuardPolicyChecks.mockReturnValue({ transfers: [transfer], isPending: true })

      const { result } = renderHook(() => useSafeShield(), { wrapper })

      expect(result.current.recipient).toEqual([undefined, undefined, true])
    })

    it.each([true, false])(
      'adds no result for a blocked transaction without transfers (Safe Pro: %s)',
      (hasProFeatures) => {
        mockUseSafeProAccess.mockReturnValue({ hasProFeatures, isLoading: false })
        mockUseGuardPolicyChecks.mockReturnValue({
          verdict: {
            status: 'blocked',
            refusal: { status: 'no-policy' },
            refusedTransfers: [],
            uncheckedTransfers: [],
          },
          transfers: [],
          isPending: false,
        })

        const { result } = renderHook(() => useSafeShield(), { wrapper })

        expect(result.current.recipient[0]).toBeUndefined()
        expect(result.current.isBlockedByPolicyGuard).toBe(true)
      },
    )

    it('keeps analyzing a transaction without transfers until the guard has answered', () => {
      mockUseGuardPolicyChecks.mockReturnValue({ transfers: [], isPending: true })

      const { result } = renderHook(() => useSafeShield(), { wrapper })

      expect(result.current.recipient).toEqual([undefined, undefined, true])
    })

    it('asks for no transfer results without Safe Pro', () => {
      mockUseSafeProAccess.mockReturnValue({ hasProFeatures: false, isLoading: false })

      renderHook(() => useSafeShield(), { wrapper })

      expect(mockUseGuardPolicyChecks).toHaveBeenLastCalledWith(undefined, false, undefined)
    })
  })

  describe('Safe Pro gating', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    it('runs the recipient and counterparty analyses for a Workspace with Safe Pro', () => {
      mockUseThreatAnalysis.mockReturnValue(buildThreatResult(Severity.OK))
      const { result } = renderHook(() => useSafeShield(), { wrapper })
      const tx = buildSafeTransaction('0x1234')
      act(() => {
        result.current.setSafeTx(tx)
        result.current.setRecipientAddresses(['0x00000000000000000000000000000000000000aa'])
      })

      expect(result.current.hasProFeatures).toBe(true)
      expect(mockUseRecipientAnalysis).toHaveBeenLastCalledWith(['0x00000000000000000000000000000000000000aa'])
      expect(mockUseCounterpartyAnalysis).toHaveBeenLastCalledWith(tx, true)
    })

    it('keeps only the threat analysis without Safe Pro: no recipient addresses, counterparty disabled', () => {
      mockUseSafeProAccess.mockReturnValue({ hasProFeatures: false, isLoading: false })
      mockUseThreatAnalysis.mockReturnValue(buildThreatResult(Severity.OK))
      const { result } = renderHook(() => useSafeShield(), { wrapper })
      const tx = buildSafeTransaction('0x1234')
      act(() => {
        result.current.setSafeTx(tx)
        result.current.setRecipientAddresses(['0x00000000000000000000000000000000000000aa'])
      })

      expect(result.current.hasProFeatures).toBe(false)
      expect(mockUseRecipientAnalysis).toHaveBeenLastCalledWith(undefined)
      expect(mockUseCounterpartyAnalysis).toHaveBeenLastCalledWith(tx, false)
      expect(mockUseThreatAnalysis).toHaveBeenCalled()
    })

    it('locks nothing in a Workspace-level flow until it picks a Safe, then gates on Safe Pro', () => {
      mockUseSafeProAccess.mockReturnValue({ hasProFeatures: false, isLoading: false })
      mockUseThreatAnalysis.mockReturnValue(buildThreatResult(Severity.OK))
      const scopeWrapper = (scope: SafeScope | undefined) =>
        function ScopeWrapper({ children }: { children: ReactNode }) {
          return (
            <SafeScopeContext.Provider value={{ scope, setScope: vi.fn(), clearScope: vi.fn() }}>
              {wrapper({ children })}
            </SafeScopeContext.Provider>
          )
        }

      const beforePick = renderHook(() => useSafeShield(), { wrapper: scopeWrapper(undefined) })
      expect(beforePick.result.current.hasProFeatures).toBe(true)

      const afterPick = renderHook(() => useSafeShield(), { wrapper: scopeWrapper({} as SafeScope) })
      expect(afterPick.result.current.hasProFeatures).toBe(false)
    })
  })

  it('should require risk confirmation for critical threats', async () => {
    mockUseThreatAnalysis.mockReturnValue(buildThreatResult(Severity.CRITICAL))

    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const { result } = renderHook(() => useSafeShield(), { wrapper })

    const tx = buildSafeTransaction('0x1234')
    act(() => {
      result.current.setSafeTx(tx)
    })

    await waitFor(
      () => {
        expect(result.current.needsRiskConfirmation).toBe(true)
        expect(result.current.isRiskConfirmed).toBe(false)
      },
      { timeout: 3000 },
    )
  })

  it('should not require risk confirmation for OK threats', async () => {
    mockUseThreatAnalysis.mockReturnValue(buildThreatResult(Severity.OK))

    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const { result } = renderHook(() => useSafeShield(), { wrapper })

    const tx = buildSafeTransaction('0x1234')
    act(() => {
      result.current.setSafeTx(tx)
    })

    await waitFor(
      () => {
        expect(result.current.needsRiskConfirmation).toBe(false)
      },
      { timeout: 3000 },
    )
  })

  it('should reset risk confirmation when transaction changes', async () => {
    mockUseThreatAnalysis.mockReturnValue(buildThreatResult(Severity.CRITICAL))

    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const { result } = renderHook(() => useSafeShield(), { wrapper })

    const tx1 = buildSafeTransaction('0x1234')
    act(() => {
      result.current.setSafeTx(tx1)
    })

    await waitFor(() => {
      expect(result.current.needsRiskConfirmation).toBe(true)
    })

    act(() => {
      result.current.setIsRiskConfirmed(true)
    })

    expect(result.current.isRiskConfirmed).toBe(true)

    const tx2 = buildSafeTransaction('0x5678')
    act(() => {
      result.current.setSafeTx(tx2)
    })

    await waitFor(() => {
      expect(result.current.isRiskConfirmed).toBe(false)
    })
  })

  it('keeps risk confirmation when the same transaction is reloaded with signatures', async () => {
    mockUseThreatAnalysis.mockReturnValue(buildThreatResult(Severity.CRITICAL))

    const createdTx = safeTxBuilder().build()
    const reloadedTx = safeTxBuilder()
      .with({ data: { ...createdTx.data, to: getAddress(createdTx.data.to) } })
      .build()
    reloadedTx.addSignature(safeSignatureBuilder().build())

    let contextSafeTx = createdTx
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={{ ...mockSafeTxContextValue, safeTx: contextSafeTx }}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const { result, rerender } = renderHook(() => useSafeShield(), { wrapper })

    await waitFor(() => {
      expect(result.current.needsRiskConfirmation).toBe(true)
    })

    act(() => {
      result.current.setIsRiskConfirmed(true)
    })

    contextSafeTx = reloadedTx
    rerender()

    expect(result.current.safeTx).toBe(reloadedTx)
    expect(result.current.isRiskConfirmed).toBe(true)
  })

  describe('risk confirmation after a late analysis result', () => {
    const noDeadlock = { recipient: [undefined, undefined, false], contract: [undefined, undefined, false] }

    // A critical threat needs the confirmation; the deadlock analysis arrives after the user confirmed.
    function renderConfirmed(initialDeadlock: unknown) {
      mockUseThreatAnalysis.mockReturnValue(buildThreatResult(Severity.CRITICAL))
      let deadlock = initialDeadlock
      mockUseCounterpartyAnalysis.mockImplementation(() => ({ ...noDeadlock, deadlock }))
      const tx = buildSafeTransaction('0x1234')
      const wrapper = ({ children }: { children: ReactNode }) => (
        <SafeTxContext.Provider value={{ ...mockSafeTxContextValue, safeTx: tx }}>
          <SafeShieldProvider>{children}</SafeShieldProvider>
        </SafeTxContext.Provider>
      )
      // isRiskConfirmed of every render, to catch a render that shows a stale confirmation
      const confirmations: boolean[] = []
      const rendered = renderHook(
        () => {
          const shield = useSafeShield()
          confirmations.push(shield.isRiskConfirmed)
          return shield
        },
        { wrapper },
      )
      act(() => {
        rendered.result.current.setIsRiskConfirmed(true)
      })
      const deliver = (next: unknown) => {
        deadlock = next
        rendered.rerender()
      }
      return { ...rendered, deliver, confirmations }
    }

    it('keeps the confirmation when a non-critical result arrives', () => {
      const { result, deliver } = renderConfirmed([undefined, undefined, true])

      deliver(DeadlockAnalysisBuilder.nestedSafeWarning())

      expect(result.current.needsRiskConfirmation).toBe(true)
      expect(result.current.isRiskConfirmed).toBe(true)
    })

    it('keeps the confirmation when the same findings arrive as new objects', () => {
      const { result, deliver } = renderConfirmed(DeadlockAnalysisBuilder.deadlockDetected())

      deliver(DeadlockAnalysisBuilder.deadlockDetected())

      expect(result.current.isRiskConfirmed).toBe(true)
    })

    it('asks again when a new critical finding arrives', () => {
      const { result, deliver } = renderConfirmed([undefined, undefined, true])

      deliver(DeadlockAnalysisBuilder.deadlockDetected())

      expect(result.current.needsRiskConfirmation).toBe(true)
      expect(result.current.isRiskConfirmed).toBe(false)
    })

    it('never renders a new critical finding as confirmed', () => {
      const { deliver, confirmations } = renderConfirmed([undefined, undefined, true])
      const rendersBefore = confirmations.length

      deliver(DeadlockAnalysisBuilder.deadlockDetected())

      expect(confirmations.slice(rendersBefore)).not.toContain(true)
    })

    it('keeps the confirmation of a transaction whose findings come back unchanged', () => {
      const { result, deliver } = renderConfirmed(DeadlockAnalysisBuilder.deadlockDetected())

      deliver([undefined, undefined, true])
      expect(result.current.isRiskConfirmed).toBe(false)
      deliver(DeadlockAnalysisBuilder.deadlockDetected())

      expect(result.current.isRiskConfirmed).toBe(true)
    })
  })

  it('should require risk confirmation for critical deadlock', async () => {
    mockUseThreatAnalysis.mockReturnValue([undefined, undefined, false])
    mockUseCounterpartyAnalysis.mockReturnValue({
      recipient: [undefined, undefined, false],
      contract: [undefined, undefined, false],
      deadlock: DeadlockAnalysisBuilder.deadlockDetected(),
    })

    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const { result } = renderHook(() => useSafeShield(), { wrapper })

    const tx = buildSafeTransaction('0x1234')
    act(() => {
      result.current.setSafeTx(tx)
    })

    await waitFor(
      () => {
        expect(result.current.needsRiskConfirmation).toBe(true)
        expect(result.current.isRiskConfirmed).toBe(false)
      },
      { timeout: 3000 },
    )
  })

  it('should require risk confirmation when multi-send has CRITICAL deadlock across addresses', async () => {
    mockUseThreatAnalysis.mockReturnValue([undefined, undefined, false])

    const multiAddressDeadlock = new DeadlockAnalysisBuilder()
      .addAddress(
        '0x0000000000000000000000000000000000000001',
        DeadlockAnalysisResultBuilder.nestedSafeWarning().build(),
      )
      .addAddress(
        '0x0000000000000000000000000000000000000002',
        DeadlockAnalysisResultBuilder.deadlockDetected().build(),
      )
      .build()

    mockUseCounterpartyAnalysis.mockReturnValue({
      recipient: [undefined, undefined, false],
      contract: [undefined, undefined, false],
      deadlock: multiAddressDeadlock,
    })

    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const { result } = renderHook(() => useSafeShield(), { wrapper })

    const tx = buildSafeTransaction('0x1234')
    act(() => {
      result.current.setSafeTx(tx)
    })

    await waitFor(
      () => {
        expect(result.current.needsRiskConfirmation).toBe(true)
      },
      { timeout: 3000 },
    )
  })

  it('should not require risk confirmation for warn deadlock', async () => {
    mockUseThreatAnalysis.mockReturnValue([undefined, undefined, false])
    mockUseCounterpartyAnalysis.mockReturnValue({
      recipient: [undefined, undefined, false],
      contract: [undefined, undefined, false],
      deadlock: DeadlockAnalysisBuilder.nestedSafeWarning(),
    })

    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const { result } = renderHook(() => useSafeShield(), { wrapper })

    const tx = buildSafeTransaction('0x1234')
    act(() => {
      result.current.setSafeTx(tx)
    })

    await waitFor(
      () => {
        expect(result.current.needsRiskConfirmation).toBe(false)
      },
      { timeout: 3000 },
    )
  })

  it('registers poisoning-only addresses for the overlay', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const addresses = ['0x00000000000000000000000000000000000000bb']
    renderHook(() => useSafeShieldForAddressPoisoning(addresses), { wrapper })

    await waitFor(() => {
      expect(mockUseRecipientAnalysisWithPoisoning).toHaveBeenLastCalledWith(expect.anything(), addresses)
    })
  })

  it('should require risk confirmation for a CRITICAL address-poisoning match', async () => {
    mockUseThreatAnalysis.mockReturnValue([undefined, undefined, false])
    ;(mockUseRecipientAnalysisWithPoisoning as Mock).mockImplementation(() => [
      {
        '0x00000000000000000000000000000000000000cc': {
          [StatusGroup.ADDRESS_POISONING]: [
            {
              severity: Severity.CRITICAL,
              type: RecipientStatus.RESEMBLES_TRUSTED_ADDRESS,
              title: 'Potential address poisoning',
              description: 'test',
            },
          ],
        },
      },
      undefined,
      false,
    ])

    const wrapper = ({ children }: { children: ReactNode }) => (
      <SafeTxContext.Provider value={mockSafeTxContextValue}>
        <SafeShieldProvider>{children}</SafeShieldProvider>
      </SafeTxContext.Provider>
    )

    const { result } = renderHook(() => useSafeShield(), { wrapper })

    await waitFor(
      () => {
        expect(result.current.needsRiskConfirmation).toBe(true)
        expect(result.current.isRiskConfirmed).toBe(false)
      },
      { timeout: 3000 },
    )
  })
})
