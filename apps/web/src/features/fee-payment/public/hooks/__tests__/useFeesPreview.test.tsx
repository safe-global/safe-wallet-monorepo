import { useState, type ReactNode } from 'react'
import { act } from '@testing-library/react'
import { skipToken } from '@reduxjs/toolkit/query'
import { renderHook } from '@/tests/test-utils'
import { useFeesPreview } from '../useFeesPreview'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { TxFlowContext, initialContext } from '@/components/tx-flow/TxFlowProvider'
import * as useGasLimitModule from '@/hooks/useGasLimit'
import * as useGasPriceModule from '@/hooks/useGasPrice'
import * as useChainsModule from '@/hooks/useChains'
import * as useSafeInfoModule from '@/hooks/useSafeInfo'
import * as useBalancesModule from '@/hooks/useBalances'
import * as useCurrencyModule from '@/hooks/useCurrency'
import * as useTrustedTokenBalancesModule from '@/hooks/loadables/useTrustedTokenBalances'
import * as useGasTokenCandidatesModule from '../../../hooks/useGasTokenCandidates'
import * as gatewayApi from '@/store/api/gateway'
import { chainBuilder } from '@/tests/builders/chains'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import type { SafeTransaction, SafeTransactionData } from '@safe-global/types-kit'

// Safe-pays requires the chain's relayer to list PAY_FROM_SAFE.
const mockChain = chainBuilder()
  .with({
    chainId: '1',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18, logoUri: 'https://eth.logo' },
    features: [],
    relayer: {
      type: 'RELAY_FEE',
      safeCreationSponsored: false,
      safeTransactionSponsored: false,
      enableTenderlySimulationBeforeRelay: false,
      gasPaymentOptions: ['SUBSCRIPTION', 'PAY_FROM_SAFE'],
    },
  })
  .build()

const mockSafe = extendedSafeInfoBuilder().with({ threshold: 2 }).build()

const buildSafeTx = (
  data: Partial<SafeTransactionData>,
  signatures: Map<string, unknown> = new Map(),
): SafeTransaction =>
  ({
    data: {
      to: mockSafe.address.value,
      value: '0',
      data: '0x',
      operation: 0,
      nonce: 0,
      safeTxGas: '0',
      baseGas: '0',
      gasPrice: '0',
      gasToken: '0x0000000000000000000000000000000000000000',
      refundReceiver: '0x0000000000000000000000000000000000000000',
      ...data,
    },
    signatures,
  }) as unknown as SafeTransaction

// ERC-20 transfer(0x38D48FaDa993b749691E93e4E62259c488bCb766, 4500000000000000) — 0.0045 WETH
const WETH_TRANSFER_CALLDATA =
  '0xa9059cbb00000000000000000000000038d48fada993b749691e93e4e62259c488bcb766000000000000000000000000000000000000000000000000000ffcb9e57d4000'

const WETH_ADDRESS = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'

const nativeSafeTx = buildSafeTx({
  to: mockSafe.address.value,
  value: '100000000000000', // 0.0001 ETH
  data: '0x',
})

const erc20SafeTx = buildSafeTx({
  to: WETH_ADDRESS,
  value: '0',
  data: WETH_TRANSFER_CALLDATA,
})

const mockTrustedBalances = (items: unknown[] | undefined, error?: Error) =>
  jest
    .spyOn(useTrustedTokenBalancesModule, 'useTrustedTokenBalances')
    .mockReturnValue([items ? { fiatTotal: '1000', items: items as never } : undefined, error, !items && !error])

const nativeBalance = {
  balance: '1000000000000000000',
  fiatBalance: '2500',
  fiatConversion: '2500', // 1 ETH = $2500
  tokenInfo: {
    address: '0x0000000000000000000000000000000000000000',
    decimals: 18,
    logoUri: 'https://eth.logo',
    name: 'Ether',
    symbol: 'ETH',
    type: 'NATIVE_TOKEN',
  },
}

const wethBalance = {
  balance: '10000000000000000',
  fiatBalance: '25',
  fiatConversion: '2500',
  tokenInfo: {
    address: WETH_ADDRESS,
    decimals: 18,
    logoUri: 'https://weth.logo',
    name: 'Wrapped Ether',
    symbol: 'WETH',
    type: 'ERC20',
  },
}

const mockSuccessfulPreview = {
  data: {
    txData: {
      chainId: '1',
      safeAddress: mockSafe.address.value,
      safeTxGas: '2409',
      baseGas: '68568',
      gasPrice: '741064438',
      gasToken: '0x0000000000000000000000000000000000000000',
      refundReceiver: '0x0000000000000000000000000000000000000000',
      numberSignatures: 2,
    },
    relayCost: { fiatCode: 'USD', fiatValue: '0.12410833692950203' },
  },
  isLoading: false,
  isFetching: false,
  error: undefined,
  refetch: jest.fn(),
} as unknown as ReturnType<typeof gatewayApi.useGetPayFromSafeFeePreviewQuery>

const emptyPreview = {
  data: undefined,
  isLoading: false,
  isFetching: false,
  error: undefined,
  refetch: jest.fn(),
} as unknown as ReturnType<typeof gatewayApi.useGetPayFromSafeFeePreviewQuery>

const loadingPreview = {
  data: undefined,
  isLoading: true,
  isFetching: true,
  error: undefined,
  refetch: jest.fn(),
} as unknown as ReturnType<typeof gatewayApi.useGetPayFromSafeFeePreviewQuery>

const withSafeTx = (safeTx: SafeTransaction | undefined) => {
  const SafeTxWrapper = ({ children }: { children: ReactNode }) => {
    const [feeGasToken, setFeeGasToken] = useState<string | undefined>(undefined)
    return (
      <SafeTxContext.Provider
        value={
          {
            safeTx,
            setSafeTx: jest.fn(),
            setSafeMessage: jest.fn(),
            setSafeMessageHash: jest.fn(),
            setSafeTxError: jest.fn(),
            setNonce: jest.fn(),
            setNonceNeeded: jest.fn(),
            setSafeTxGas: jest.fn(),
            setTxOrigin: jest.fn(),
            feeGasToken,
            setFeeGasToken,
            isReadOnly: false,
          } as never
        }
      >
        {children}
      </SafeTxContext.Provider>
    )
  }
  return SafeTxWrapper
}

const withProposer = (safeTx: SafeTransaction | undefined) => {
  const SafeTxWrapper = withSafeTx(safeTx)
  const ProposerWrapper = ({ children }: { children: ReactNode }) => (
    <TxFlowContext.Provider value={{ ...initialContext, isProposing: true }}>
      <SafeTxWrapper>{children}</SafeTxWrapper>
    </TxFlowContext.Provider>
  )
  return ProposerWrapper
}

const ETH_ADDRESS = '0x0000000000000000000000000000000000000000'

const candidateEth = {
  address: ETH_ADDRESS,
  symbol: 'ETH',
  logoUri: 'https://eth.logo',
  decimals: 18,
  fiatBalance: '2500',
}

const candidateWeth = {
  address: WETH_ADDRESS,
  symbol: 'WETH',
  logoUri: 'https://weth.logo',
  decimals: 18,
  fiatBalance: '25',
}

describe('useFeesPreview', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    jest.spyOn(useChainsModule, 'useCurrentChain').mockReturnValue(mockChain)
    jest.spyOn(useSafeInfoModule, 'default').mockReturnValue({
      safe: mockSafe,
      safeAddress: mockSafe.address.value,
      safeLoaded: true,
      safeLoading: false,
    })
    mockTrustedBalances([nativeBalance, wethBalance])
    jest.spyOn(useGasTokenCandidatesModule, 'useGasTokenCandidates').mockReturnValue({
      candidates: [candidateEth, candidateWeth],
      defaultAddress: ETH_ADDRESS,
      hasGasTokenList: true,
    })
    jest.spyOn(useGasLimitModule, 'default').mockReturnValue({ gasLimit: BigInt(21000), gasLimitLoading: false })
    jest
      .spyOn(useGasPriceModule, 'default')
      .mockReturnValue([{ maxFeePerGas: BigInt(20000000000), maxPriorityFeePerGas: undefined }, undefined, false])
  })

  it('returns execution fee as FREE with no amount/currency/percentage label', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.executionFee).toEqual({ label: 'Execution fee', isFree: true })
    expect(result.current.executionFee.amount).toBeUndefined()
    expect(result.current.executionFee.currency).toBeUndefined()
  })

  it('renders signer mode and never queries the preview when the chain has no RELAY_FEE relayer', () => {
    jest.spyOn(useChainsModule, 'useCurrentChain').mockReturnValue(
      chainBuilder()
        .with({ ...mockChain, relayer: null })
        .build(),
    )
    const spy = jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    // Multi-sig signer mode (threshold 2): execution fee stays free, gas is not quoted.
    expect(result.current.executionFee).toEqual({ label: 'Execution fee', isFree: true })
    expect(result.current.gasFee).toEqual({ label: 'Gas fee', note: 'Calculated at execution' })
    expect(result.current.loading).toBe(false)
    // No candidates and no change handler → the UI takes the locked signer-pays notice
    // (PLA-1435) instead of offering a "Pay fees from: Safe" choice that can never work.
    expect(result.current.availableGasTokens).toEqual([])
    expect(result.current.onGasTokenChange).toBeUndefined()
    expect(result.current.canCoverFees).toBe(true)
    expect(spy.mock.calls.length).toBeGreaterThan(0)
    spy.mock.calls.forEach(([arg]) => expect(arg).toBe(skipToken))
  })

  it('maps a successful preview response to gasFee amount + fiat (canCoverFees = true)', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.canCoverFees).toBe(true)
    expect(result.current.loading).toBe(false)
    expect(result.current.gasFee.currency).toBe('ETH')
    expect(result.current.gasFee.amount).toMatch(/^0\.00005/)
    expect(result.current.gasFee.fiatAmount).toBeDefined()
  })

  it('computes single-currency totalOutgoing for native transfer (send + gas in ETH)', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.totalOutgoing).toBeDefined()
    expect(result.current.totalOutgoing?.primary[0].currency).toBe('ETH')
    // 0.0001 ETH send + ~0.0000526 ETH gas ≈ 0.0001526 ETH
    expect(result.current.totalOutgoing?.primary[0].amount).toMatch(/^0\.00015/)
    expect(result.current.totalOutgoing?.fees).toBeUndefined()
    expect(result.current.totalOutgoing?.fiatTotal).toBeDefined()
  })

  it('computes two-currency totalOutgoing for ERC-20 transfer (send in token, gas in ETH)', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(erc20SafeTx) })

    expect(result.current.totalOutgoing).toBeDefined()
    expect(result.current.totalOutgoing?.primary).toEqual([{ amount: '0.0045', currency: 'WETH' }])
    expect(result.current.totalOutgoing?.fees?.currency).toBe('ETH')
    expect(result.current.totalOutgoing?.fees?.amount).toMatch(/^0\.00005/)
    expect(result.current.totalOutgoing?.fiatTotal).toBeDefined()
  })

  it('shows the fee alone as totalOutgoing for a contract call that moves no funds', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)
    const contractCall = buildSafeTx({ to: mockSafe.address.value, value: '0', data: '0xdeadbeef' })

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(contractCall) })

    expect(result.current.totalOutgoing?.primary).toEqual([])
    expect(result.current.totalOutgoing?.fees?.currency).toBe('ETH')
  })

  it('renders totalOutgoing as gas-only for a reject-shape safeTx (value=0, data=0x)', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)
    const rejectTx = buildSafeTx({ to: mockSafe.address.value, value: '0', data: '0x' })

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(rejectTx) })

    expect(result.current.totalOutgoing).toBeDefined()
    expect(result.current.totalOutgoing?.primary).toEqual([])
    expect(result.current.totalOutgoing?.fees?.currency).toBe('ETH')
    // gasFeeBaseUnits = (2409 + 68568) * 741064438 ≈ 5.26e13 → ~0.00005 ETH
    expect(result.current.totalOutgoing?.fees?.amount).toMatch(/^0\.00005/)
    expect(result.current.totalOutgoing?.fiatTotal).toBeDefined()
  })

  it('exposes candidates as availableGasTokens and defaults selection to defaultAddress', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.availableGasTokens).toEqual([candidateEth, candidateWeth])
    expect(result.current.selectedGasToken).toBe(ETH_ADDRESS)
  })

  it('updates selectedGasToken when onGasTokenChange is called, and preview re-fires with new gasToken', () => {
    const previewSpy = jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.selectedGasToken).toBe(ETH_ADDRESS)

    act(() => {
      result.current.onGasTokenChange?.(WETH_ADDRESS)
    })

    expect(result.current.selectedGasToken).toBe(WETH_ADDRESS)
    const lastCallArg = previewSpy.mock.calls.at(-1)?.[0]
    expect(lastCallArg).toMatchObject({ tx: expect.objectContaining({ gasToken: WETH_ADDRESS }) })
  })

  it('renders gas fee in the selected gas token symbol (WETH) when user picks a non-native token', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    act(() => {
      result.current.onGasTokenChange?.(WETH_ADDRESS)
    })

    expect(result.current.gasFee.currency).toBe('WETH')
  })

  it('forgets user selection when the token drops out of candidates', () => {
    const spy = jest.spyOn(useGasTokenCandidatesModule, 'useGasTokenCandidates').mockReturnValue({
      candidates: [candidateEth, candidateWeth],
      defaultAddress: ETH_ADDRESS,
      hasGasTokenList: true,
    })
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result, rerender } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
      wrapper: withSafeTx(nativeSafeTx),
    })

    act(() => {
      result.current.onGasTokenChange?.(WETH_ADDRESS)
    })
    expect(result.current.selectedGasToken).toBe(WETH_ADDRESS)

    // WETH balance drops to zero — no longer a candidate
    spy.mockReturnValue({
      candidates: [candidateEth],
      defaultAddress: ETH_ADDRESS,
      hasGasTokenList: true,
    })
    rerender()

    expect(result.current.selectedGasToken).toBe(ETH_ADDRESS)
  })

  it('preserves user selection across a transient empty-candidates render', () => {
    // Simulates Back/Forward between flow steps: useGasTokenCandidates re-mounts and reports
    // an empty candidates list for one tick before the new probes resolve. The cleanup must NOT
    // wipe the persisted selection during that window.
    const spy = jest.spyOn(useGasTokenCandidatesModule, 'useGasTokenCandidates').mockReturnValue({
      candidates: [candidateEth, candidateWeth],
      defaultAddress: ETH_ADDRESS,
      hasGasTokenList: true,
    })
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result, rerender } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
      wrapper: withSafeTx(nativeSafeTx),
    })

    act(() => {
      result.current.onGasTokenChange?.(WETH_ADDRESS)
    })
    expect(result.current.selectedGasToken).toBe(WETH_ADDRESS)

    // Empty candidates window — user navigated Back, balances not yet repopulated
    spy.mockReturnValue({ candidates: [], defaultAddress: undefined, hasGasTokenList: true })
    rerender()
    expect(result.current.selectedGasToken).toBe(WETH_ADDRESS)

    // Candidates repopulated with WETH still usable — selection unchanged
    spy.mockReturnValue({
      candidates: [candidateEth, candidateWeth],
      defaultAddress: ETH_ADDRESS,
      hasGasTokenList: true,
    })
    rerender()
    expect(result.current.selectedGasToken).toBe(WETH_ADDRESS)
  })

  it('keeps the user selection while the gas tokens list is missing', () => {
    const spy = jest.spyOn(useGasTokenCandidatesModule, 'useGasTokenCandidates').mockReturnValue({
      candidates: [candidateEth, candidateWeth],
      defaultAddress: ETH_ADDRESS,
      hasGasTokenList: true,
    })
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

    const { result, rerender } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
      wrapper: withSafeTx(nativeSafeTx),
    })

    act(() => {
      result.current.onGasTokenChange?.(WETH_ADDRESS)
    })

    // The gas tokens request failed on a refetch: WETH is gone from candidates, but not because it can't pay
    spy.mockReturnValue({ candidates: [candidateEth], defaultAddress: ETH_ADDRESS, hasGasTokenList: false })
    rerender()

    expect(result.current.selectedGasToken).toBe(WETH_ADDRESS)
  })

  it('falls back to ZERO_ADDRESS when there is no default and no user selection', () => {
    jest.spyOn(useGasTokenCandidatesModule, 'useGasTokenCandidates').mockReturnValue({
      candidates: [],
      defaultAddress: undefined,
      hasGasTokenList: true,
    })
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.selectedGasToken).toBe(ETH_ADDRESS)
    expect(result.current.availableGasTokens).toEqual([])
  })

  it('returns loading state while preview is fetching', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(loadingPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.loading).toBe(true)
    expect(result.current.canCoverFees).toBe(true)
  })

  describe('while the Workspace currency loads', () => {
    afterEach(() => jest.restoreAllMocks())

    it('shows the gas fee as loading, with no fiat value in another currency', () => {
      jest.spyOn(useCurrencyModule, 'default').mockReturnValue(undefined)
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(nativeSafeTx),
      })

      expect(result.current.loading).toBe(true)
      expect(result.current.error).toBe(false)
      expect(result.current.canCoverFees).toBe(true)
      expect(result.current.gasFee).toEqual({ label: 'Gas fee', currency: 'ETH' })
    })
  })

  it('shows "Calculated at execution" when preview is unavailable on a multi-sig Safe (PLA-1465)', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.canCoverFees).toBe(false)
    expect(result.current.gasFee.note).toBe('Calculated at execution')
    expect(result.current.gasFee.amount).toBeUndefined()
    expect(result.current.gasFee.currency).toBeUndefined()
    expect(result.current.error).toBe(false)
    expect(result.current.totalOutgoing).toBeUndefined()
  })

  it('falls back to local gas estimation for single-signer Safes when preview is unavailable', () => {
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)
    const singleSignerSafe = extendedSafeInfoBuilder().with({ threshold: 1 }).build()
    jest.spyOn(useSafeInfoModule, 'default').mockReturnValue({
      safe: singleSignerSafe,
      safeAddress: singleSignerSafe.address.value,
      safeLoaded: true,
      safeLoading: false,
    })

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(result.current.canCoverFees).toBe(false)
    expect(result.current.gasFee.amount).toBeDefined()
    expect(result.current.gasFee.currency).toBe('ETH')
  })

  it('skips the preview query and routes to signer-pays when no Safe-side gas tokens are available', () => {
    jest.spyOn(useGasTokenCandidatesModule, 'useGasTokenCandidates').mockReturnValue({
      candidates: [],
      defaultAddress: undefined,
      hasGasTokenList: true,
    })
    const previewSpy = jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)

    const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(nativeSafeTx) })

    expect(previewSpy.mock.calls.at(-1)?.[0]).toBe(skipToken)
    expect(result.current.canCoverFees).toBe(true)
    expect(result.current.availableGasTokens).toEqual([])
    expect(result.current.gasFee.note).toBe('Calculated at execution')
  })

  describe('signer-pays mode (Safe→Signer toggle)', () => {
    it('skips the CGW preview query in Signer mode', () => {
      const previewSpy = jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)

      renderHook(() => useFeesPreview(), { wrapper: withSafeTx(nativeSafeTx) })

      expect(previewSpy.mock.calls.at(-1)?.[0]).toBe(skipToken)
    })

    it('shows "Calculated at execution" note for multi-signer Safes (executor unknown at sign time)', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)

      const { result } = renderHook(() => useFeesPreview(), { wrapper: withSafeTx(nativeSafeTx) })

      expect(result.current.gasFee.note).toBe('Calculated at execution')
      expect(result.current.gasFee.amount).toBeUndefined()
      expect(result.current.gasFee.currency).toBeUndefined()
      expect(result.current.canCoverFees).toBe(true)
    })

    describe('single-signer Safes', () => {
      beforeEach(() => {
        jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)
        const singleSignerSafe = extendedSafeInfoBuilder().with({ threshold: 1 }).build()
        jest.spyOn(useSafeInfoModule, 'default').mockReturnValue({
          safe: singleSignerSafe,
          safeAddress: singleSignerSafe.address.value,
          safeLoaded: true,
          safeLoading: false,
        })
      })

      it('shows "Calculated at execution" and no total outgoing while signing', () => {
        const { result } = renderHook(() => useFeesPreview(), { wrapper: withSafeTx(nativeSafeTx) })

        expect(result.current.gasFee.note).toBe('Calculated at execution')
        expect(result.current.gasFee.amount).toBeUndefined()
        expect(result.current.totalOutgoing).toBeUndefined()
        expect(result.current.canCoverFees).toBe(true)
      })

      it('uses the local EOA gas estimate at execution, with no total outgoing', () => {
        const { result } = renderHook(() => useFeesPreview({ isExecution: true }), {
          wrapper: withSafeTx(nativeSafeTx),
        })

        expect(result.current.gasFee.note).toBeUndefined()
        expect(result.current.gasFee.amount).toBeDefined()
        expect(result.current.gasFee.currency).toBe('ETH')
        expect(result.current.totalOutgoing).toBeUndefined()
        expect(result.current.canCoverFees).toBe(true)
      })
    })
  })

  describe("when the gas can't be estimated locally", () => {
    const singleSignerSafe = extendedSafeInfoBuilder().with({ threshold: 1 }).build()

    beforeEach(() => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)
      jest.spyOn(useSafeInfoModule, 'default').mockReturnValue({
        safe: singleSignerSafe,
        safeAddress: singleSignerSafe.address.value,
        safeLoaded: true,
        safeLoading: false,
      })
    })

    it('skips the gas estimation for a proposer and shows "Calculated at execution"', () => {
      const gasLimitSpy = jest.spyOn(useGasLimitModule, 'default')

      const { result } = renderHook(() => useFeesPreview(), { wrapper: withProposer(nativeSafeTx) })

      expect(gasLimitSpy).toHaveBeenCalled()
      expect(gasLimitSpy.mock.calls.every(([safeTx]) => safeTx === undefined)).toBe(true)
      expect(result.current.gasFee.note).toBe('Calculated at execution')
      expect(result.current.gasFee.amount).toBeUndefined()
    })

    it('shows "Calculated at execution" in Signer mode when the estimation fails', () => {
      jest
        .spyOn(useGasLimitModule, 'default')
        .mockReturnValue({ gasLimitError: new Error('revert'), gasLimitLoading: false })

      const { result } = renderHook(() => useFeesPreview(), { wrapper: withSafeTx(nativeSafeTx) })

      expect(result.current.gasFee.note).toBe('Calculated at execution')
      expect(result.current.gasFee.amount).toBeUndefined()
    })

    it('shows "Calculated at execution" when executing a signed Signer-pays tx whose estimation fails', () => {
      jest
        .spyOn(useGasLimitModule, 'default')
        .mockReturnValue({ gasLimitError: new Error('revert'), gasLimitLoading: false })
      const signedSignerPaysTx = buildSafeTx(
        { to: singleSignerSafe.address.value, value: '100000000000000', data: '0x', gasToken: ETH_ADDRESS },
        new Map([['0xSigner', {}]]),
      )

      const { result } = renderHook(() => useFeesPreview({ isExecution: true }), {
        wrapper: withSafeTx(signedSignerPaysTx),
      })

      expect(result.current.isLegacySigned).toBe(true)
      expect(result.current.gasFee.note).toBe('Calculated at execution')
      expect(result.current.gasFee.amount).toBeUndefined()
    })
  })

  it('falls back to ETH when chain is unavailable (single-signer Safe)', () => {
    jest.spyOn(useChainsModule, 'useCurrentChain').mockReturnValue(undefined)
    jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)
    const singleSignerSafe = extendedSafeInfoBuilder().with({ threshold: 1 }).build()
    jest.spyOn(useSafeInfoModule, 'default').mockReturnValue({
      safe: singleSignerSafe,
      safeAddress: singleSignerSafe.address.value,
      safeLoaded: true,
      safeLoading: false,
    })

    const { result } = renderHook(() => useFeesPreview({ isExecution: true, isPayFromSafe: true }), {
      wrapper: withSafeTx(undefined),
    })

    expect(result.current.gasFee.currency).toBe('ETH')
  })

  describe('a gas token with 6 decimals (USDC)', () => {
    const USDC_ADDRESS = '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359'
    // 117,154 gas at 1 base unit per gas: 0.117154 USDC. Priced with 18 decimals it would read as dust.
    const USDC_FEE = { safeTxGas: '43644', baseGas: '73510', gasPrice: '1' }

    const usdcBalance = {
      balance: '1000000',
      fiatBalance: '1',
      fiatConversion: '1',
      tokenInfo: {
        address: USDC_ADDRESS,
        decimals: 6,
        logoUri: 'https://usdc.logo',
        name: 'USD Coin',
        symbol: 'USDC',
        type: 'ERC20',
      },
    }
    const candidateUsdc = {
      address: USDC_ADDRESS,
      symbol: 'USDC',
      logoUri: 'https://usdc.logo',
      decimals: 6,
      fiatBalance: '1',
    }

    beforeEach(() => {
      jest.spyOn(useBalancesModule, 'default').mockReturnValue(buildBalances([nativeBalance, usdcBalance]))
      jest.spyOn(useGasTokenCandidatesModule, 'useGasTokenCandidates').mockReturnValue({
        candidates: [candidateEth, candidateUsdc],
        defaultAddress: ETH_ADDRESS,
        hasGasTokenList: true,
      })
    })

    it('prices the quoted fee in the token decimals on a new transaction', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue({
        ...mockSuccessfulPreview,
        data: {
          txData: { ...mockSuccessfulPreview.data!.txData, ...USDC_FEE, gasToken: USDC_ADDRESS },
          relayCost: { fiatCode: 'USD', fiatValue: '0.117154' },
        },
      } as unknown as ReturnType<typeof gatewayApi.useGetPayFromSafeFeePreviewQuery>)

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(nativeSafeTx),
      })

      act(() => {
        result.current.onGasTokenChange?.(USDC_ADDRESS)
      })

      expect(result.current.gasFee.currency).toBe('USDC')
      expect(result.current.gasFee.amount).toMatch(/^0\.117/)
      expect(result.current.gasFee.fiatAmount).toBeDefined()
    })

    it('prices the quoted fee of an 8-decimal token in its own decimals', () => {
      const WBTC_ADDRESS = '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599'
      jest.spyOn(useGasTokenCandidatesModule, 'useGasTokenCandidates').mockReturnValue({
        candidates: [candidateEth, { ...candidateUsdc, address: WBTC_ADDRESS, symbol: 'WBTC', decimals: 8 }],
        defaultAddress: ETH_ADDRESS,
        hasGasTokenList: true,
      })
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue({
        ...mockSuccessfulPreview,
        data: {
          txData: { ...mockSuccessfulPreview.data!.txData, ...USDC_FEE, gasToken: WBTC_ADDRESS },
          relayCost: { fiatCode: 'USD', fiatValue: '110' },
        },
      } as unknown as ReturnType<typeof gatewayApi.useGetPayFromSafeFeePreviewQuery>)

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(nativeSafeTx),
      })
      act(() => {
        result.current.onGasTokenChange?.(WBTC_ADDRESS)
      })

      // 117,154 base units with 8 decimals: 0.00117154 WBTC
      expect(result.current.gasFee.currency).toBe('WBTC')
      expect(result.current.gasFee.amount).toMatch(/^0\.00117/)
    })

    // Fails until PLA-2559: the symbol and decimals of a locked fee token come only from the balances.
    it.todo('keeps the symbol and decimals of a locked USDC fee when USDC is missing from the balances')

    describe('when the Safe sends USDC and pays the fee in USDC', () => {
      // transfer(0x38D4…b766, 0.95 USDC)
      const sendUsdcSafeTx = buildSafeTx({
        to: USDC_ADDRESS,
        value: '0',
        data: '0xa9059cbb00000000000000000000000038d48fada993b749691e93e4e62259c488bcb76600000000000000000000000000000000000000000000000000000000000e7ef0',
      })

      const renderPayingInUsdc = () => {
        jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue({
          ...mockSuccessfulPreview,
          data: {
            txData: { ...mockSuccessfulPreview.data!.txData, ...USDC_FEE, gasToken: USDC_ADDRESS },
            relayCost: { fiatCode: 'USD', fiatValue: '0.117154' },
          },
        } as unknown as ReturnType<typeof gatewayApi.useGetPayFromSafeFeePreviewQuery>)
        const view = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
          wrapper: withSafeTx(sendUsdcSafeTx),
        })
        act(() => {
          view.result.current.onGasTokenChange?.(USDC_ADDRESS)
        })
        return view
      }

      it('cannot when it holds the amount sent but not the fee too', () => {
        // 1 USDC < 0.95 sent + 0.117 fee
        expect(renderPayingInUsdc().result.current.safeHasEnoughGas).toBe(false)
      })

      it('can when it holds the amount sent plus the fee', () => {
        jest
          .spyOn(useBalancesModule, 'default')
          .mockReturnValue(buildBalances([nativeBalance, { ...usdcBalance, balance: '2000000' }]))

        expect(renderPayingInUsdc().result.current.safeHasEnoughGas).toBe(true)
      })
    })

    it('prices the signed fee in the token decimals on a locked transaction', () => {
      const previewSpy = jest
        .spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery')
        .mockReturnValue(mockSuccessfulPreview)
      const signedUsdcSafeTx = buildSafeTx(
        {
          to: mockSafe.address.value,
          value: '100000000000000',
          data: '0x',
          ...USDC_FEE,
          gasToken: USDC_ADDRESS,
          refundReceiver: '0xc918e75504D1B0c741Eb4236B72Dae7A52401E95',
        },
        new Map([['0xSigner', {}]]),
      )

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(signedUsdcSafeTx),
      })

      expect(result.current.gasFee.currency).toBe('USDC')
      expect(result.current.gasFee.amount).toMatch(/^0\.117/)
      // 0.117154 USDC at $1
      expect(result.current.gasFee.fiatAmount).toMatch(/0\.12/)
      expect(previewSpy.mock.calls.at(-1)?.[0]).toBe(skipToken)
    })
  })

  describe('confirmation flow (second signer)', () => {
    // Pay from Safe fingerprint: baseGas/gasPrice non-zero AND refundReceiver != ZERO_ADDRESS.
    const SAFE_PAYS = {
      safeTxGas: '2409',
      baseGas: '68568',
      gasPrice: '741064438',
      refundReceiver: '0xc918e75504D1B0c741Eb4236B72Dae7A52401E95',
    }

    const signedNativeSafeTx = buildSafeTx(
      { to: mockSafe.address.value, value: '100000000000000', data: '0x', gasToken: ETH_ADDRESS, ...SAFE_PAYS },
      new Map([['0xSigner', {}]]),
    )

    const signedWethGasSafeTx = buildSafeTx(
      { to: mockSafe.address.value, value: '100000000000000', data: '0x', gasToken: WETH_ADDRESS, ...SAFE_PAYS },
      new Map([['0xSigner', {}]]),
    )

    it('marks the fee params as locked and locks the gas token from safeTx.data.gasToken', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(signedWethGasSafeTx),
      })

      expect(result.current.hasLockedFeeParams).toBe(true)
      expect(result.current.selectedGasToken).toBe(WETH_ADDRESS)
      expect(result.current.onGasTokenChange).toBeUndefined()
    })

    it('exposes only the locked token in availableGasTokens, resolved from balances', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(signedWethGasSafeTx),
      })

      expect(result.current.availableGasTokens).toEqual([
        expect.objectContaining({ address: WETH_ADDRESS, symbol: 'WETH', logoUri: 'https://weth.logo' }),
      ])
    })

    it('resolves native metadata from the chain when gasToken is the zero address', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(signedNativeSafeTx),
      })

      expect(result.current.availableGasTokens).toEqual([
        expect.objectContaining({ address: ETH_ADDRESS, symbol: 'ETH', logoUri: 'https://eth.logo' }),
      ])
    })

    it('locks the fee params of a proposal the Safe pays for, even without signatures', () => {
      const previewSpy = jest
        .spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery')
        .mockReturnValue(mockSuccessfulPreview)
      const proposedWethGasSafeTx = buildSafeTx({
        to: mockSafe.address.value,
        value: '100000000000000',
        data: '0x',
        gasToken: WETH_ADDRESS,
        ...SAFE_PAYS,
      })

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(proposedWethGasSafeTx),
      })

      expect(result.current.hasLockedFeeParams).toBe(true)
      expect(result.current.selectedGasToken).toBe(WETH_ADDRESS)
      expect(result.current.gasFee.currency).toBe('WETH')
      expect(previewSpy.mock.calls.at(-1)?.[0]).toBe(skipToken)
    })

    it('skips the CGW preview query — confirmers derive fees from the signed payload', () => {
      const previewSpy = jest
        .spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery')
        .mockReturnValue(mockSuccessfulPreview)

      renderHook(() => useFeesPreview({ isPayFromSafe: true }), { wrapper: withSafeTx(signedWethGasSafeTx) })

      expect(previewSpy.mock.calls.at(-1)?.[0]).toBe(skipToken)
    })

    describe('a locked ERC-20 fee token the Safe no longer holds', () => {
      const USDC_ADDRESS = '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359'
      // 123,830 base units: 0.12383 USDC. Read with 18 decimals it would be dust.
      const signedUsdcSafeTx = buildSafeTx(
        {
          to: mockSafe.address.value,
          value: '100000000000000',
          data: '0x',
          safeTxGas: '43644',
          baseGas: '80186',
          gasPrice: '1',
          gasToken: USDC_ADDRESS,
          refundReceiver: '0xc918e75504D1B0c741Eb4236B72Dae7A52401E95',
        },
        new Map([['0xSigner', {}]]),
      )

      const withTxDetails = (gasTokenInfo: unknown) => {
        const SafeTxWrapper = withSafeTx(signedUsdcSafeTx)
        const TxDetailsWrapper = ({ children }: { children: ReactNode }) => (
          <TxFlowContext.Provider
            value={{
              ...initialContext,
              txDetails: { detailedExecutionInfo: { type: 'MULTISIG', gasTokenInfo } } as never,
            }}
          >
            <SafeTxWrapper>{children}</SafeTxWrapper>
          </TxFlowContext.Provider>
        )
        return TxDetailsWrapper
      }

      beforeEach(() => {
        // The Safe's USDC went to 0, so the balances no longer list it
        jest.spyOn(useBalancesModule, 'default').mockReturnValue(buildBalances([nativeBalance]))
      })

      it('keeps the symbol and decimals from the transaction details', () => {
        jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)
        const usdcInfo = {
          address: USDC_ADDRESS,
          decimals: 6,
          logoUri: 'https://usdc.logo',
          name: 'USD Coin',
          symbol: 'USDC',
          type: 'ERC20',
        }

        const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
          wrapper: withTxDetails(usdcInfo),
        })

        expect(result.current.availableGasTokens).toEqual([expect.objectContaining({ symbol: 'USDC', decimals: 6 })])
        expect(result.current.gasFee.currency).toBe('USDC')
        expect(result.current.gasFee.amount).toBe('0.12383')
        // No balance, so no price: no fiat rather than $0.00
        expect(result.current.gasFee.fiatAmount).toBeUndefined()
        expect(result.current.safeHasEnoughGas).toBe(false)
        expect(result.current.totalOutgoing?.fees).toEqual(
          expect.objectContaining({ currency: 'USDC', amount: '0.12383' }),
        )
      })

      it('ignores token info for another token', () => {
        jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)
        const otherInfo = {
          address: WETH_ADDRESS,
          decimals: 18,
          logoUri: '',
          name: 'Wrapped Ether',
          symbol: 'WETH',
          type: 'ERC20',
        }

        const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
          wrapper: withTxDetails(otherInfo),
        })

        expect(result.current.gasFee.currency).toBe('')
      })
    })

    it('derives gasFee amount + fiat from the signed safeTx.data (not CGW)', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)
      const lockedSafeTx = buildSafeTx(
        {
          to: mockSafe.address.value,
          value: '100000000000000',
          data: '0x',
          gasToken: ETH_ADDRESS,
          ...SAFE_PAYS,
        },
        new Map([['0xSigner', {}]]),
      )

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(lockedSafeTx),
      })

      // gasFeeBaseUnits = (2409 + 68568) * 741064438 ≈ 5.26e13 → ~0.00005 ETH
      expect(result.current.gasFee.currency).toBe('ETH')
      expect(result.current.gasFee.amount).toMatch(/^0\.00005/)
      // fiat = gasFeeBaseUnits in ETH * fiatConversion (2500) → ~$0.13
      expect(result.current.gasFee.fiatAmount).toBeDefined()
      expect(result.current.loading).toBe(false)
      expect(result.current.canCoverFees).toBe(true)
    })

    describe('whether the Safe can cover the signed fee', () => {
      // Sends 0.0001 ETH and pays at most ~0.00005 ETH of gas.
      const lockedSafeTx = buildSafeTx(
        { to: mockSafe.address.value, value: '100000000000000', data: '0x', gasToken: ETH_ADDRESS, ...SAFE_PAYS },
        new Map([['0xSigner', {}]]),
      )

      const render = () =>
        renderHook(() => useFeesPreview({ isExecution: true, isPayFromSafe: true }), {
          wrapper: withSafeTx(lockedSafeTx),
        })

      beforeEach(() => {
        jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)
      })

      it('can when it holds the amount sent plus the fee', () => {
        expect(render().result.current.safeHasEnoughGas).toBe(true)
      })

      it('cannot when it holds the amount sent but not the fee', () => {
        mockTrustedBalances([{ ...nativeBalance, balance: '100000000000000' }])

        expect(render().result.current.safeHasEnoughGas).toBe(false)
      })

      it('cannot when it holds none of the gas token', () => {
        mockTrustedBalances([])

        expect(render().result.current.safeHasEnoughGas).toBe(false)
      })

      it('can on Polygon, reading the native token from the Transaction Service balances', () => {
        // As the Transaction Service returns them on Polygon: the native token at the zero address, and POL
        // again as an ERC-20 at 0x…1010. The portfolio has only the second, which is why the hook doesn't read it.
        mockTrustedBalances([
          { ...nativeBalance, tokenInfo: { ...nativeBalance.tokenInfo, symbol: 'MATIC', name: 'Matic' } },
          {
            ...nativeBalance,
            tokenInfo: {
              ...nativeBalance.tokenInfo,
              address: '0x0000000000000000000000000000000000001010',
              type: 'ERC20',
              symbol: 'POL',
              name: 'POL',
            },
          },
        ])

        expect(render().result.current.safeHasEnoughGas).toBe(true)
      })

      it('is unknown while the balances load', () => {
        mockTrustedBalances(undefined)

        expect(render().result.current.safeHasEnoughGas).toBeUndefined()
      })

      it('is unknown when the balances fail to load', () => {
        mockTrustedBalances(undefined, new Error('Failed to fetch'))

        expect(render().result.current.safeHasEnoughGas).toBeUndefined()
      })
    })

    it('renders totalOutgoing as gas-only for a reject-shape signed safeTx with native gas', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)
      const lockedReject = buildSafeTx(
        {
          to: mockSafe.address.value,
          value: '0',
          data: '0x',
          gasToken: ETH_ADDRESS,
          ...SAFE_PAYS,
        },
        new Map([['0xSigner', {}]]),
      )

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(lockedReject),
      })

      expect(result.current.totalOutgoing).toBeDefined()
      expect(result.current.totalOutgoing?.primary).toEqual([])
      expect(result.current.totalOutgoing?.fees?.currency).toBe('ETH')
      expect(result.current.totalOutgoing?.fees?.amount).toMatch(/^0\.00005/)
    })

    it('locks the UI as legacy-signed for a signed Signer-pays tx (gasToken=0x0, baseGas=0)', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)
      // Signer-pays signed tx: gasPrice/baseGas are zero and refundReceiver is ZERO_ADDRESS, so
      // it's not a Safe-pays confirmer. The hook locks the UI anyway (no editable selectors)
      // and surfaces "Calculated at execution" — same as a pre-M2 queue item.
      const signedSignerPaysTx = buildSafeTx(
        { to: mockSafe.address.value, value: '100000000000000', data: '0x', gasToken: ETH_ADDRESS },
        new Map([['0xSigner', {}]]),
      )

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(signedSignerPaysTx),
      })

      expect(result.current.isLegacySigned).toBe(true)
      expect(result.current.hasLockedFeeParams).toBe(true)
      expect(result.current.gasFee.note).toBe('Calculated at execution')
      expect(result.current.gasFee.amount).toBeUndefined()
    })

    it('estimates the gas fee for a fully signed Signer-pays tx (Execute step of a multi-sig)', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)
      const fullySignedSignerPaysTx = buildSafeTx(
        { to: mockSafe.address.value, value: '100000000000000', data: '0x', gasToken: ETH_ADDRESS },
        new Map([
          ['0xSigner1', {}],
          ['0xSigner2', {}],
        ]),
      )

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(fullySignedSignerPaysTx),
      })

      expect(result.current.isLegacySigned).toBe(true)
      expect(result.current.gasFee.note).toBeUndefined()
      expect(result.current.gasFee.amount).toBeDefined()
    })

    it('estimates the gas fee at execution for the last signer of an m/n Safe, one signature short', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(mockSuccessfulPreview)
      const oneShortSignerPaysTx = buildSafeTx(
        { to: mockSafe.address.value, value: '100000000000000', data: '0x', gasToken: ETH_ADDRESS },
        new Map([['0xSigner1', {}]]),
      )

      const { result } = renderHook(() => useFeesPreview({ isExecution: true }), {
        wrapper: withSafeTx(oneShortSignerPaysTx),
      })

      expect(result.current.gasFee.note).toBeUndefined()
      expect(result.current.gasFee.amount).toBeDefined()
    })

    it('renders totalOutgoing in the locked ERC-20 gas token for a reject-shape signed safeTx', () => {
      jest.spyOn(gatewayApi, 'useGetPayFromSafeFeePreviewQuery').mockReturnValue(emptyPreview)
      const lockedRejectWeth = buildSafeTx(
        {
          to: mockSafe.address.value,
          value: '0',
          data: '0x',
          gasToken: WETH_ADDRESS,
          ...SAFE_PAYS,
        },
        new Map([['0xSigner', {}]]),
      )

      const { result } = renderHook(() => useFeesPreview({ isPayFromSafe: true }), {
        wrapper: withSafeTx(lockedRejectWeth),
      })

      expect(result.current.totalOutgoing).toBeDefined()
      expect(result.current.totalOutgoing?.primary).toEqual([])
      expect(result.current.totalOutgoing?.fees?.currency).toBe('WETH')
    })
  })
})
