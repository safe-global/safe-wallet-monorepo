import { type ReactNode } from 'react'
import { act, renderHook } from '@/tests/test-utils'
import { createMockSafeTransaction } from '@/tests/transactions'
import { TxFlowContext, initialContext } from '@/components/tx-flow/TxFlowProvider'
import { getStoreInstance } from '@/store'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { feePaymentSourcePreferenceSlice } from '../../store/feePaymentSourcePreferenceSlice'
import { useGasPayerSelection } from '../useGasPayerSelection'
import type { FeesPreviewData } from '../useFeesPreview'

const SIGNER = '0xAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAa'

const mockUseWallet = jest.fn<ConnectedWallet | null, []>()
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: () => mockUseWallet(),
}))

/** What the chain's relayer sponsors; the default offers everything the selector can show. */
let gasPaymentOptions: string[] = ['PAY_FROM_SAFE', 'SUBSCRIPTION', 'FREE_DAILY_LIMIT']
jest.mock('@/hooks/useChains', () => ({
  useCurrentChain: () => ({
    chainId: '11155111',
    nativeCurrency: { symbol: 'ETH', decimals: 18, logoUri: 'eth.svg' },
    relayer: { type: 'RELAY_FEE', gasPaymentOptions },
  }),
}))

jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({ safe: { threshold: 1 }, safeAddress: '0xSafe' }),
}))

jest.mock('@/features/safe-shield/public/hooks/useSafeShield', () => ({
  useSafeShieldForTxData: jest.fn(),
}))

const mockUseSafeSponsoredTxs = jest.fn()
jest.mock('@/features/spaces/public/hooks/useSafeSponsoredTxs', () => ({
  useSafeSponsoredTxs: () => mockUseSafeSponsoredTxs(),
}))

const NATIVE = { address: ZERO_ADDRESS, symbol: 'ETH', logoUri: '' }
const mockUseFeesPreview = jest.fn<FeesPreviewData, [unknown?]>()
jest.mock('../useFeesPreview', () => ({
  useFeesPreview: (args: unknown) => mockUseFeesPreview(args),
}))

// The Safe's gas token candidates follow the tokens the fees mock offers.
let mockHasGasTokenList = true
jest.mock('../../../hooks/useGasTokenCandidates', () => ({
  useGasTokenCandidates: (tx: unknown) => ({
    candidates: tx ? (mockUseFeesPreview().availableGasTokens ?? []) : [],
    defaultAddress: undefined,
    hasGasTokenList: mockHasGasTokenList,
  }),
}))

const mockUsePayFromSafeFeePreview = jest.fn()
jest.mock('../usePayFromSafeFeePreview', () => ({
  usePayFromSafeFeePreview: (args: { enabled: boolean }) => mockUsePayFromSafeFeePreview(args),
}))

const QUOTE = {
  data: {
    txData: { safeTxGas: '12983', baseGas: '72094', gasPrice: '1000000000', gasToken: ZERO_ADDRESS },
    relayCost: { fiatValue: '0.2', fiatCode: 'USD' },
  },
  isLoading: false,
  isFetching: false,
  error: undefined,
}

const buildFees = (overrides: Partial<FeesPreviewData> = {}): FeesPreviewData => ({
  canCoverFees: true,
  executionFee: { label: 'Execution fee', isFree: true },
  gasFee: { label: 'Gas fee', amount: '0.00001', currency: 'ETH' },
  availableGasTokens: [NATIVE],
  selectedGasToken: ZERO_ADDRESS,
  ...overrides,
})

const preference = (pick: 'PAY_FROM_SAFE' | 'WALLET') => ({
  initialReduxState: { [feePaymentSourcePreferenceSlice.name]: { [SIGNER.toLowerCase()]: pick } },
})

const unsignedTx = createMockSafeTransaction({ to: '0x1', data: '0x', value: '1' })

const renderSelection = (options?: ReturnType<typeof preference>) =>
  renderHook(() => useGasPayerSelection({ safeTx: unsignedTx, offer: null, step: 'sign' }), {
    ...options,
  })

const persisted = () => getStoreInstance().getState()[feePaymentSourcePreferenceSlice.name]

describe('useGasPayerSelection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasGasTokenList = true
    // The preference slice is persisted to localStorage, which would carry picks across tests
    localStorage.clear()
    gasPaymentOptions = ['PAY_FROM_SAFE', 'SUBSCRIPTION', 'FREE_DAILY_LIMIT']
    mockUseWallet.mockReturnValue({ address: SIGNER } as unknown as ConnectedWallet)
    mockUseSafeSponsoredTxs.mockReturnValue({ isPro: false, left: undefined, meter: undefined })
    mockUseFeesPreview.mockReturnValue(buildFees())
    // Mirrors RTK Query: a skipped query has no data, no error and is not loading
    mockUsePayFromSafeFeePreview.mockImplementation(({ enabled }: { enabled: boolean }) =>
      enabled ? QUOTE : { data: undefined, error: undefined, isLoading: false, isFetching: false },
    )
  })

  const quoteRequested = () => mockUsePayFromSafeFeePreview.mock.calls.some(([args]) => args.enabled)

  it('defaults to Signer wallet when nothing is remembered', () => {
    const { result } = renderSelection()

    expect(result.current.choice).toBe('WALLET')
    expect(result.current.view?.payer).toEqual({
      kind: 'choice',
      value: 'WALLET',
      options: ['PAY_FROM_SAFE', 'WALLET'],
    })
    expect(result.current.isPayFromSafe).toBe(false)
    // The selector falls back to its signer-pays explanation
    expect(result.current.view?.gasToken.lockedReason).toBeUndefined()
  })

  it('starts on Safe account when the signer picked it last time', () => {
    const { result } = renderSelection(preference('PAY_FROM_SAFE'))

    expect(result.current.choice).toBe('PAY_FROM_SAFE')
    expect(result.current.isPayFromSafe).toBe(true)
  })

  it('starts on Signer wallet when the signer picked it last time', () => {
    const { result } = renderSelection(preference('WALLET'))

    expect(result.current.choice).toBe('WALLET')
    expect(result.current.isPayFromSafe).toBe(false)
  })

  it('remembers a Safe account pick', () => {
    const { result } = renderSelection()

    act(() => result.current.setChoice('PAY_FROM_SAFE'))

    expect(result.current.choice).toBe('PAY_FROM_SAFE')
    expect(result.current.isPayFromSafe).toBe(true)
    expect(persisted()).toEqual({ [SIGNER.toLowerCase()]: 'PAY_FROM_SAFE' })
  })

  it('prices the quote in the same render the signer picks Safe account', () => {
    const { result } = renderSelection()

    act(() => result.current.setChoice('PAY_FROM_SAFE'))

    expect(result.current.isPayFromSafe).toBe(true)
    expect(mockUseFeesPreview).toHaveBeenLastCalledWith({ isExecution: false, isPayFromSafe: true })
  })

  it('remembers a Signer wallet pick', () => {
    const { result } = renderSelection(preference('PAY_FROM_SAFE'))

    act(() => result.current.setChoice('WALLET'))

    expect(result.current.choice).toBe('WALLET')
    expect(result.current.isPayFromSafe).toBe(false)
    expect(persisted()).toEqual({ [SIGNER.toLowerCase()]: 'WALLET' })
  })

  it("shows the Safe-pays fee priced in the gas token's decimals", () => {
    const USDC = { address: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', symbol: 'USDC', logoUri: '' }
    mockUseFeesPreview.mockReturnValue(
      buildFees({
        availableGasTokens: [USDC],
        selectedGasToken: USDC.address,
        gasFee: { label: 'Gas fee', amount: '1.5', currency: 'USDC', fiatAmount: '$1.50' },
      }),
    )
    mockUsePayFromSafeFeePreview.mockImplementation(({ enabled }: { enabled: boolean }) =>
      enabled
        ? {
            ...QUOTE,
            data: {
              ...QUOTE.data,
              txData: { safeTxGas: '0', baseGas: '1500000', gasPrice: '1', gasToken: USDC.address },
            },
          }
        : { data: undefined, error: undefined, isLoading: false, isFetching: false },
    )

    const { result } = renderSelection(preference('PAY_FROM_SAFE'))

    expect(result.current.view?.gasFee).toEqual({ amount: '1.5', currency: 'USDC', fiatAmount: '$1.50' })
  })

  it('says the token is the only one that can pay fees once the gas tokens list is known', () => {
    const { result } = renderSelection(preference('PAY_FROM_SAFE'))

    expect(result.current.view?.gasToken.lockedReason).toBe('ONLY_TOKEN')
  })

  it("says the other gas tokens couldn't be loaded, not that the token is the only one, without the list", () => {
    mockHasGasTokenList = false

    const { result } = renderSelection(preference('PAY_FROM_SAFE'))

    expect(result.current.isPayFromSafe).toBe(true)
    expect(result.current.view?.gasToken.lockedReason).toBe('GAS_TOKENS_UNAVAILABLE')
  })

  it('falls back to Signer wallet without forgetting Safe account while the Safe cannot pay', () => {
    mockUseFeesPreview.mockReturnValue(buildFees({ availableGasTokens: [] }))

    const { result, rerender } = renderSelection(preference('PAY_FROM_SAFE'))

    expect(result.current.choice).toBe('WALLET')
    expect(result.current.isPayFromSafe).toBe(false)
    expect(persisted()).toEqual({ [SIGNER.toLowerCase()]: 'PAY_FROM_SAFE' })

    mockUseFeesPreview.mockReturnValue(buildFees())
    rerender()

    expect(result.current.choice).toBe('PAY_FROM_SAFE')
    expect(result.current.isPayFromSafe).toBe(true)
  })

  it("shows the chain's native token when the Safe holds none", () => {
    mockUseFeesPreview.mockReturnValue(buildFees({ availableGasTokens: [] }))

    const { result } = renderSelection()

    expect(result.current.view?.gasToken).toEqual(
      expect.objectContaining({
        tokens: [{ address: ZERO_ADDRESS, symbol: 'ETH', logoUri: 'eth.svg' }],
        selected: ZERO_ADDRESS,
        locked: true,
      }),
    )
  })

  it.each(['sign', 'execute'] as const)(
    "shows the chain's native token for the signer wallet when the Safe holds only an ERC-20 (%s)",
    (step) => {
      const USDC = { address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', symbol: 'USDC', logoUri: '' }
      mockUseFeesPreview.mockReturnValue(buildFees({ availableGasTokens: [USDC], selectedGasToken: USDC.address }))

      const { result } = renderHook(() => useGasPayerSelection({ safeTx: unsignedTx, offer: null, step }))

      expect(result.current.choice).toBe('WALLET')
      expect(result.current.view?.gasToken).toEqual(
        expect.objectContaining({
          tokens: [{ address: ZERO_ADDRESS, symbol: 'ETH', logoUri: 'eth.svg' }],
          selected: ZERO_ADDRESS,
          locked: true,
        }),
      )
    },
  )

  it('ignores a remembered Safe account pick for a Pro Workspace with sponsored transactions left', () => {
    mockUseSafeSponsoredTxs.mockReturnValue({ isPro: true, left: 10, meter: { quota: 50, resetsAt: null } })

    const { result } = renderSelection(preference('PAY_FROM_SAFE'))

    expect(result.current.choice).toBe('WALLET')
    expect(result.current.view?.payer).toEqual({ kind: 'locked', value: 'SPONSORED' })
    expect(result.current.view?.gasToken.lockedReason).toBe('SPONSORED')
    expect(result.current.isPayFromSafe).toBe(false)
  })

  it('does not remember a pick when no wallet is connected', () => {
    mockUseWallet.mockReturnValue(null)
    const { result } = renderSelection()

    act(() => result.current.setChoice('PAY_FROM_SAFE'))

    expect(result.current.choice).toBe('PAY_FROM_SAFE')
    expect(persisted()).toEqual({})
  })
  it('does not request a quote while Signer wallet is chosen', () => {
    const { result } = renderSelection()

    expect(result.current.choice).toBe('WALLET')
    expect(quoteRequested()).toBe(false)
  })

  it('requests the quote once Safe account is chosen', () => {
    const { result } = renderSelection()

    act(() => result.current.setChoice('PAY_FROM_SAFE'))

    expect(quoteRequested()).toBe(true)
    expect(result.current.view?.gasFee).toEqual(expect.objectContaining({ currency: 'ETH' }))
    expect(result.current.hasQuoteError).toBe(false)
  })

  it('holds the CTA while the Safe account quote loads', () => {
    mockUsePayFromSafeFeePreview.mockImplementation(({ enabled }: { enabled: boolean }) => ({
      data: undefined,
      error: undefined,
      isLoading: enabled,
      isFetching: enabled,
    }))

    const { result } = renderSelection(preference('PAY_FROM_SAFE'))

    expect(result.current.isQuoteLoading).toBe(true)
    expect(result.current.view?.gasFee).toEqual({ loading: true })
  })

  it('flags a failed Safe account quote instead of falling back to signer-pays', () => {
    mockUsePayFromSafeFeePreview.mockImplementation(({ enabled }: { enabled: boolean }) => ({
      data: undefined,
      error: enabled ? { status: 500 } : undefined,
      isLoading: false,
      isFetching: false,
    }))

    const { result } = renderSelection(preference('PAY_FROM_SAFE'))

    expect(result.current.choice).toBe('PAY_FROM_SAFE')
    expect(result.current.hasQuoteError).toBe(true)
    expect(result.current.view?.gasFee).toEqual({ error: true })
  })

  it('does not flag a quote error while Signer wallet is chosen', () => {
    mockUsePayFromSafeFeePreview.mockReturnValue({
      data: undefined,
      error: { status: 500 },
      isLoading: false,
      isFetching: false,
    })

    const { result } = renderSelection()

    expect(result.current.hasQuoteError).toBe(false)
  })
  it('keeps Safe account and the failed quote when the fees preview falls back', () => {
    mockUsePayFromSafeFeePreview.mockImplementation(({ enabled }: { enabled: boolean }) => ({
      data: undefined,
      error: enabled ? { status: 500 } : undefined,
      isLoading: false,
      isFetching: false,
    }))
    // `useFeesPreview` reports it cannot cover fees once its own preview fails
    mockUseFeesPreview.mockReturnValue(buildFees({ canCoverFees: false }))

    const { result, rerender } = renderSelection(preference('PAY_FROM_SAFE'))
    rerender()

    expect(result.current.choice).toBe('PAY_FROM_SAFE')
    expect(result.current.hasQuoteError).toBe(true)
    expect(result.current.isPayFromSafe).toBe(true)
    expect(mockUsePayFromSafeFeePreview.mock.calls.every(([args]) => args.enabled)).toBe(true)
  })
  describe('as a proposer', () => {
    const ProposingWrapper = ({ children }: { children: ReactNode }) => (
      <TxFlowContext.Provider value={{ ...initialContext, isProposing: true }}>
        <>{children}</>
      </TxFlowContext.Provider>
    )

    it('lets the proposer pick Safe account, as a first signer would', () => {
      const { result } = renderHook(() => useGasPayerSelection({ safeTx: unsignedTx, offer: null, step: 'sign' }), {
        wrapper: ProposingWrapper,
        ...preference('PAY_FROM_SAFE'),
      })

      expect(result.current.view?.payer).toEqual({
        kind: 'choice',
        value: 'PAY_FROM_SAFE',
        options: ['PAY_FROM_SAFE', 'WALLET'],
      })
      expect(result.current.isPayFromSafe).toBe(true)
    })
  })

  describe("signing a proposer's tx", () => {
    const ProposalWrapper = ({ children }: { children: ReactNode }) => (
      <TxFlowContext.Provider value={{ ...initialContext, txId: 'proposal-id' }}>
        <>{children}</>
      </TxFlowContext.Provider>
    )

    it('keeps the payer the proposer picked: no Safe account, no quote', () => {
      const { result } = renderHook(() => useGasPayerSelection({ safeTx: unsignedTx, offer: null, step: 'sign' }), {
        wrapper: ProposalWrapper,
        ...preference('PAY_FROM_SAFE'),
      })

      expect(result.current.choice).toBe('WALLET')
      expect(result.current.view?.payer).toEqual({ kind: 'locked', value: 'WALLET' })
      expect(quoteRequested()).toBe(false)
      expect(result.current.isPayFromSafe).toBe(false)
    })
  })

  describe('footer', () => {
    it('is the Pro upsell for a Safe outside a Workspace where the chain sponsors plans', () => {
      const { result } = renderSelection()

      expect(result.current.view?.footer).toEqual({ kind: 'upsell' })
    })

    it.each([
      { condition: 'has sponsored transactions left', left: 30, planState: 'PRO_SPONSORED_LEFT' },
      { condition: 'has used all its sponsored transactions', left: 0, planState: 'PRO_NO_SPONSORED' },
    ])(
      "is the Workspace's meter on a chain that sponsors plans, for a Safe whose plan $condition",
      ({ left, planState }) => {
        mockUseSafeSponsoredTxs.mockReturnValue({
          isPro: true,
          isSponsoringWithheld: false,
          left,
          meter: { quota: 50, resetsAt: null },
        })

        const { result } = renderSelection()

        expect(result.current.planState).toBe(planState)
        expect(result.current.view?.footer).toEqual({
          kind: 'counter',
          left,
          quota: 50,
          resetsAt: null,
          isSubscription: true,
        })
      },
    )

    it('shows the trial notice when the trial withholds sponsoring, and lets the user pick who pays', () => {
      mockUseSafeSponsoredTxs.mockReturnValue({
        isPro: true,
        isSponsoringWithheld: true,
        left: 0,
        meter: { quota: 0, resetsAt: null },
      })

      const { result } = renderSelection()

      expect(result.current.planState).toBe('PRO_SPONSORING_WITHHELD')
      expect(result.current.view?.footer).toEqual({ kind: 'trial' })
      expect(result.current.view?.payer).toEqual({
        kind: 'choice',
        value: 'WALLET',
        options: ['PAY_FROM_SAFE', 'WALLET'],
      })
    })

    it('is empty where the chain sponsors no plans, whatever the Safe', () => {
      gasPaymentOptions = ['PAY_FROM_SAFE', 'FREE_DAILY_LIMIT']
      mockUseSafeSponsoredTxs.mockReturnValue({ isPro: true, left: 10, meter: { quota: 50, resetsAt: null } })

      const { result } = renderSelection()

      expect(result.current.view?.footer).toEqual({ kind: 'none' })
    })
  })

  describe('on a chain whose relayer does not offer Pay from Safe', () => {
    beforeEach(() => {
      gasPaymentOptions = []
      mockUseFeesPreview.mockReturnValue(buildFees({ availableGasTokens: [] }))
    })

    it('still shows the card, with the Signer wallet locked and no footer', () => {
      const { result } = renderSelection()

      expect(result.current.view?.payer).toEqual({ kind: 'locked', value: 'WALLET' })
      expect(result.current.view?.gasToken).toEqual(
        expect.objectContaining({
          tokens: [{ address: ZERO_ADDRESS, symbol: 'ETH', logoUri: 'eth.svg' }],
          locked: true,
        }),
      )
      expect(result.current.view?.footer).toEqual({ kind: 'none' })
      expect(quoteRequested()).toBe(false)
    })

    it('ignores a remembered Safe account pick', () => {
      const { result } = renderSelection(preference('PAY_FROM_SAFE'))

      expect(result.current.choice).toBe('WALLET')
      expect(result.current.isPayFromSafe).toBe(false)
    })

    it('shows the Pro upsell where the chain sponsors plans', () => {
      gasPaymentOptions = ['SUBSCRIPTION']

      const { result } = renderSelection()

      expect(result.current.view?.payer).toEqual({ kind: 'locked', value: 'WALLET' })
      expect(result.current.view?.footer).toEqual({ kind: 'upsell' })
    })
  })

  describe('a Pro Safe on a chain whose relayer sponsors no plans', () => {
    beforeEach(() => {
      mockUseSafeSponsoredTxs.mockReturnValue({ isPro: true, left: 10, meter: { quota: 50, resetsAt: null } })
    })

    it('locks the Signer wallet at signing instead of promising the Pro plan', () => {
      gasPaymentOptions = ['FREE_DAILY_LIMIT']
      mockUseFeesPreview.mockReturnValue(buildFees({ availableGasTokens: [] }))

      const { result } = renderSelection()

      expect(result.current.planState).toBe('FREE')
      expect(result.current.view?.payer).toEqual({ kind: 'locked', value: 'WALLET' })
      expect(result.current.view?.footer).toEqual({ kind: 'none' })
    })

    it('offers Safe account where the chain offers Pay from Safe', () => {
      gasPaymentOptions = ['PAY_FROM_SAFE']

      const { result } = renderSelection()

      expect(result.current.view?.payer).toEqual({
        kind: 'choice',
        value: 'WALLET',
        options: ['PAY_FROM_SAFE', 'WALLET'],
      })
    })
  })

  describe('executing a tx signed with the Safe paying', () => {
    const safePaidTx = createMockSafeTransaction({ to: '0x1', data: '0x', value: '1' })
    Object.assign(safePaidTx.data, {
      safeTxGas: '2409',
      baseGas: '68568',
      gasPrice: '741064438',
      refundReceiver: '0xc918e75504D1B0c741Eb4236B72Dae7A52401E95',
    })
    safePaidTx.addSignature({ signer: SIGNER, data: '0x1234', staticPart: () => '0x', dynamicPart: () => '' } as never)

    const renderExecution = () =>
      renderHook(() => useGasPayerSelection({ safeTx: safePaidTx, offer: null, step: 'execute' }))

    it('warns and flags it when the Safe cannot cover the fee', () => {
      mockUseFeesPreview.mockReturnValue(buildFees({ hasLockedFeeParams: true, safeHasEnoughGas: false }))

      const { result } = renderExecution()

      expect(result.current.isLocked).toBe(true)
      expect(result.current.view?.safeHasEnoughGas).toBe(false)
      expect(result.current.safeCannotCoverFee).toBe(true)
    })

    it('does not flag it when the Safe covers the fee', () => {
      mockUseFeesPreview.mockReturnValue(buildFees({ hasLockedFeeParams: true, safeHasEnoughGas: true }))

      expect(renderExecution().result.current.safeCannotCoverFee).toBe(false)
    })

    it('does not flag it while the balance is unknown', () => {
      mockUseFeesPreview.mockReturnValue(buildFees({ hasLockedFeeParams: true, safeHasEnoughGas: undefined }))

      expect(renderExecution().result.current.safeCannotCoverFee).toBe(false)
    })
  })

  describe('total outgoing', () => {
    const TOTAL: FeesPreviewData['totalOutgoing'] = {
      primary: [{ amount: '1', currency: 'ETH' }],
      fees: { amount: '0.00001', currency: 'ETH' },
      fiatTotal: '$2.50',
    }

    beforeEach(() => {
      mockUseFeesPreview.mockReturnValue(buildFees({ totalOutgoing: TOTAL }))
    })

    it('is shown when the Safe account pays', () => {
      const { result } = renderSelection(preference('PAY_FROM_SAFE'))

      expect(result.current.view?.payer.value).toBe('PAY_FROM_SAFE')
      expect(result.current.view?.totalOutgoing).toEqual(TOTAL)
    })

    it('is shown for a tx signed with the Safe paying', () => {
      const safePaidTx = createMockSafeTransaction({ to: '0x1', data: '0x', value: '1' })
      Object.assign(safePaidTx.data, {
        safeTxGas: '2409',
        baseGas: '68568',
        gasPrice: '741064438',
        refundReceiver: '0xc918e75504D1B0c741Eb4236B72Dae7A52401E95',
      })
      safePaidTx.addSignature({
        signer: SIGNER,
        data: '0x1234',
        staticPart: () => '0x',
        dynamicPart: () => '',
      } as never)

      const { result } = renderHook(() => useGasPayerSelection({ safeTx: safePaidTx, offer: null, step: 'execute' }))

      expect(result.current.view?.payer).toEqual({ kind: 'locked', value: 'PAY_FROM_SAFE' })
      expect(result.current.view?.totalOutgoing).toEqual(TOTAL)
    })

    it('is hidden when the signer wallet pays', () => {
      const { result } = renderSelection(preference('WALLET'))

      expect(result.current.view?.payer.value).toBe('WALLET')
      expect(result.current.view?.totalOutgoing).toBeUndefined()
    })

    it('is hidden when the Pro plan pays', () => {
      mockUseSafeSponsoredTxs.mockReturnValue({ isPro: true, left: 49, meter: { quota: 50, resetsAt: null } })

      const { result } = renderSelection()

      expect(result.current.view?.payer).toEqual({ kind: 'locked', value: 'SPONSORED' })
      expect(result.current.view?.totalOutgoing).toBeUndefined()
    })
  })

  describe('sponsor at execution', () => {
    const signedTx = createMockSafeTransaction({ to: '0x1', data: '0x', value: '1' })
    signedTx.addSignature({ signer: SIGNER, data: '0x1234', staticPart: () => '0x', dynamicPart: () => '' } as never)

    const renderExecution = (offer: Parameters<typeof useGasPayerSelection>[0]['offer']) =>
      renderHook(() => useGasPayerSelection({ safeTx: signedTx, offer, step: 'execute' }))

    it('is the plan for a Pro Workspace', () => {
      mockUseSafeSponsoredTxs.mockReturnValue({ isPro: true, left: 49, meter: { quota: 50, resetsAt: null } })
      const { result } = renderExecution({ option: 'SUBSCRIPTION', left: 49, spaceId: '1' } as never)

      expect(result.current.choice).toBe('SPONSORED')
      expect(result.current.view?.sponsorKind).toBe('plan')
    })

    it("is the chain's free transactions for a Safe outside a Workspace", () => {
      const { result } = renderExecution({ option: 'FREE_DAILY_LIMIT', relays: { remaining: 1, limit: 5 } } as never)

      expect(result.current.choice).toBe('SPONSORED')
      expect(result.current.view?.sponsorKind).toBe('free')
      expect(result.current.view?.footer).toEqual(expect.objectContaining({ kind: 'counter', isSubscription: false }))
    })

    it("is the campaign's free transactions while it is on offer", () => {
      gasPaymentOptions = ['NO_FEE_CAMPAIGN']
      const { result } = renderExecution({ option: 'NO_FEE_CAMPAIGN', disabledReason: null, remaining: 2, limit: 5 })

      expect(result.current.choice).toBe('SPONSORED')
      expect(result.current.view?.sponsorKind).toBe('free')
      expect(result.current.view?.footer).toEqual({ kind: 'campaign', left: 2, limit: 5 })
    })

    it('locks the wallet without a footer where the chain sponsors nothing', () => {
      gasPaymentOptions = ['PAY_FROM_SAFE']
      const { result } = renderExecution(null)

      expect(result.current.choice).toBe('WALLET')
      expect(result.current.view?.payer).toEqual({ kind: 'locked', value: 'WALLET' })
      expect(result.current.view?.footer).toEqual({ kind: 'none' })
    })
  })
})
