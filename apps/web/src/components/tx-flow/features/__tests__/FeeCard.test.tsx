import { useState, type ReactElement } from 'react'
import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import type { SafeTransaction, SafeTransactionData } from '@safe-global/types-kit'
import { act, render, screen, waitFor, within } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useGasPayerSelection } from '@/features/fee-payment/public/hooks/useGasPayerSelection'
import GasPayerSelector from '@/features/fee-payment/public/components/GasPayerSelector'
import { FEE_COLLECTORS } from '@/features/fee-payment/public/constants'
import { feePaymentSourcePreferenceSlice } from '@/features/fee-payment/public/store/feePaymentSourcePreferenceSlice'

// The real Fees card on the real hooks (useGasPayerSelection, useFeesPreview, useGasTokenCandidates and the
// gateway queries). The gateway is MSW; only what sits around the card is mocked: wallet, Safe, chain,
// balances, the signer's gas estimate and Safe Shield.

const SIGNER = '0xAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAa'
const SAFE = '0x239b90D9024A78d69640ceE1A0c0Ab0D8C8B7B25'
const RECIPIENT = '0x38D48FaDa993b749691E93e4E62259c488bCb766'
const ETH = '0x0000000000000000000000000000000000000000'
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'

const GAS_TOKENS_URL = `${GATEWAY_URL}/v1/chains/1/fees/gas-tokens`
const PREVIEW_URL = `${GATEWAY_URL}/v1/chains/1/fees/${SAFE}/preview`

// 117,154 gas: 0.000117154 ETH at 1 gwei (shown as 0.00012), or 0.117154 USDC at 1 base unit per gas.
const FEE_GAS = { safeTxGas: '43644', baseGas: '73510' }

const mockUseWallet = jest.fn<ConnectedWallet | null, []>()
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: () => mockUseWallet(),
  useSigner: () => null,
}))

const mockChain = {
  chainId: '1',
  chainName: 'Ethereum',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18, logoUri: '' },
  relayer: { type: 'RELAY_FEE', gasPaymentOptions: ['PAY_FROM_SAFE'] },
  features: [],
}
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [mockChain], loading: false }),
  useChain: () => mockChain,
  useCurrentChain: () => mockChain,
  useHasFeature: () => false,
}))

jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({
    safe: { threshold: 2, chainId: '1', deployed: true, address: { value: SAFE } },
    safeAddress: SAFE,
    safeLoaded: true,
  }),
}))

const mockBalances = jest.fn()
jest.mock('@/hooks/useBalances', () => ({
  __esModule: true,
  default: () => ({ balances: mockBalances(), loaded: true, loading: false }),
}))
jest.mock('@/hooks/loadables/useTrustedTokenBalances', () => ({
  useTrustedTokenBalances: () => [mockBalances(), undefined, false],
}))

jest.mock('@/hooks/useGasLimit', () => ({
  __esModule: true,
  default: () => ({ gasLimit: BigInt(100000), gasLimitLoading: false }),
}))
jest.mock('@/hooks/useGasPrice', () => ({
  __esModule: true,
  default: () => [{ maxFeePerGas: BigInt(1000000000), maxPriorityFeePerGas: undefined }, undefined, false],
}))

jest.mock('@/features/safe-shield/public/hooks/useSafeShield', () => ({
  useSafeShieldForTxData: jest.fn(),
}))

jest.mock('@/features/spaces/public/hooks/useSafeSponsoredTxs', () => ({
  useSafeSponsoredTxs: () => ({ isPro: false, left: undefined, meter: undefined }),
}))

const ethBalance = {
  balance: '1000000000000000000',
  fiatBalance: '2500',
  fiatConversion: '2500',
  tokenInfo: { address: ETH, decimals: 18, logoUri: '', name: 'Ether', symbol: 'ETH', type: 'NATIVE_TOKEN' },
}

const usdcBalance = (balance: string) => ({
  balance,
  fiatBalance: String(Number(balance) / 1e6),
  fiatConversion: '1',
  tokenInfo: { address: USDC, decimals: 6, logoUri: '', name: 'USD Coin', symbol: 'USDC', type: 'ERC20' },
})

const holding = (...items: unknown[]) => mockBalances.mockReturnValue({ fiatTotal: '2501', items })

const buildSafeTx = (data: Partial<SafeTransactionData>, signers: string[] = []): SafeTransaction =>
  ({
    data: {
      to: RECIPIENT,
      value: '100000000000000', // 0.0001 ETH
      data: '0x',
      operation: 0,
      nonce: 5,
      safeTxGas: '0',
      baseGas: '0',
      gasPrice: '0',
      gasToken: ETH,
      refundReceiver: ETH,
      ...data,
    },
    signatures: new Map(signers.map((signer) => [signer, {}])),
  }) as unknown as SafeTransaction

// transfer(RECIPIENT, 0.95 USDC)
const sendUsdcTx = buildSafeTx({
  to: USDC,
  value: '0',
  data: `0xa9059cbb${RECIPIENT.slice(2).toLowerCase().padStart(64, '0')}${(950000).toString(16).padStart(64, '0')}`,
})

/** The fee card as FeePayerProvider + FeeCard wire it at the sign step, without the slot registry. */
const FeeCard = ({ safeTx, step }: { safeTx: SafeTransaction; step: 'sign' | 'execute' }): ReactElement | null => {
  const selection = useGasPayerSelection({ safeTx, offer: null, step })
  return <GasPayerSelector selection={selection} />
}

// Re-renders the flow alone. `render`'s wrapper builds a new store on every render, so `rerender` would drop the RTK cache.
let refreshFlow = () => {}

const Flow = ({ safeTx, step = 'sign' }: { safeTx: SafeTransaction; step?: 'sign' | 'execute' }): ReactElement => {
  const [feeGasToken, setFeeGasToken] = useState<string | undefined>()
  const [, setRefreshes] = useState(0)
  refreshFlow = () => setRefreshes((count) => count + 1)
  return (
    <SafeTxContext.Provider value={{ safeTx, feeGasToken, setFeeGasToken } as never}>
      <FeeCard safeTx={safeTx} step={step} />
    </SafeTxContext.Provider>
  )
}

const quoteRequests: Array<{ gasToken: string }> = []

const serveGasTokens = (response: () => Response) => server.use(http.get(GAS_TOKENS_URL, response))

const listUsdc = () =>
  serveGasTokens(() =>
    HttpResponse.json({ count: 1, next: null, previous: null, results: [{ address: USDC, symbol: 'USDC' }] }),
  )

const serveQuotes = () =>
  server.use(
    http.post(PREVIEW_URL, async ({ request }) => {
      const body = (await request.json()) as { gasToken: string }
      quoteRequests.push(body)
      const inUsdc = body.gasToken.toLowerCase() === USDC.toLowerCase()
      return HttpResponse.json({
        txData: {
          chainId: '1',
          safeAddress: SAFE,
          ...FEE_GAS,
          gasPrice: inUsdc ? '1' : '1000000000',
          gasToken: body.gasToken,
          refundReceiver: FEE_COLLECTORS[0],
          numberSignatures: 2,
        },
        relayCost: { fiatCode: 'USD', fiatValue: inUsdc ? '0.117154' : '0.29' },
      })
    }),
  )

// The signer picked Safe account last time, so the card opens on it.
const renderFlow = (safeTx: SafeTransaction, step?: 'sign' | 'execute') =>
  render(<Flow safeTx={safeTx} step={step} />, {
    initialReduxState: { [feePaymentSourcePreferenceSlice.name]: { [SIGNER.toLowerCase()]: 'PAY_FROM_SAFE' } } as never,
  })

const gasFeeRow = () => screen.getByTestId('gas-fee-row')

const pickFeesToken = async (symbol: string) => {
  await userEvent.click(screen.getByTestId('gas-token-selector'))
  await userEvent.click(await screen.findByRole('menuitem', { name: new RegExp(`^${symbol}`) }))
}

describe('Fees card with ERC-20 fee tokens', () => {
  beforeEach(() => {
    quoteRequests.length = 0
    mockUseWallet.mockReturnValue({ address: SIGNER } as ConnectedWallet)
    holding(ethBalance, usdcBalance('5000000'))
    serveQuotes()
  })

  describe.each([
    ['fails with 503', () => serveGasTokens(() => HttpResponse.json({ results: [] }, { status: 503 }))],
    ['fails with no network', () => serveGasTokens(() => HttpResponse.error())],
  ])('when the gas token list %s', (_, failGasTokens) => {
    it('lets the Safe account pay in ETH and says the other tokens could not be loaded', async () => {
      failGasTokens()

      renderFlow(buildSafeTx({}))

      expect(await screen.findByTestId('fee-payer-selector')).toHaveTextContent('Safe account')
      await waitFor(() => expect(gasFeeRow()).toHaveTextContent(/0\.00012 ETH/))
      expect(
        await screen.findByLabelText(
          "The other tokens that can pay fees couldn't be loaded. This Safe account pays them in ETH.",
        ),
      ).toBeInTheDocument()
      expect(quoteRequests.every(({ gasToken }) => gasToken === ETH)).toBe(true)
    })
  })

  it('updates the whole card when the signer picks USDC', async () => {
    listUsdc()

    renderFlow(buildSafeTx({}))
    await waitFor(() => expect(gasFeeRow()).toHaveTextContent(/ETH/))
    await pickFeesToken('USDC')

    await waitFor(() => expect(gasFeeRow()).toHaveTextContent(/0\.117\d* USDC/))
    expect(gasFeeRow()).toHaveTextContent(/\$\s?0\.12/)
    expect(quoteRequests.at(-1)?.gasToken).toBe(USDC)
    const total = screen.getByText('Total outgoing').closest('div')!.parentElement!
    expect(within(total).getByText(/0\.0001 ETH/)).toBeInTheDocument()
    expect(within(total).getByText(/0\.117\d* USDC/)).toBeInTheDocument()
  })

  it.each([
    ['1', true],
    ['2', false],
  ])('with %s USDC, sending 0.95 USDC and paying the fee in USDC, warns about the balance: %s', async (usdc, warns) => {
    listUsdc()
    holding(ethBalance, usdcBalance(String(Number(usdc) * 1e6)))

    renderFlow(sendUsdcTx)
    await waitFor(() => expect(gasFeeRow()).toHaveTextContent(/ETH/))
    await pickFeesToken('USDC')
    await waitFor(() => expect(gasFeeRow()).toHaveTextContent(/USDC/))

    expect(screen.queryByText(/Insufficient USDC balance to cover the gas fee/) !== null).toBe(warns)
  })

  it('shows the signed USDC fee of a locked transaction without a new quote', async () => {
    listUsdc()
    const signedInUsdc = buildSafeTx({ ...FEE_GAS, gasPrice: '1', gasToken: USDC, refundReceiver: FEE_COLLECTORS[0] }, [
      '0xSigner',
    ])

    renderFlow(signedInUsdc, 'execute')

    expect(await screen.findByTestId('fee-payer-locked')).toHaveTextContent('Safe account')
    expect(screen.getByLabelText("Set at signing and can't be changed.")).toBeInTheDocument()
    expect(gasFeeRow()).toHaveTextContent(/0\.117\d* USDC/)
    expect(gasFeeRow()).toHaveTextContent(/\$\s?0\.12/)
    expect(quoteRequests).toEqual([])
  })

  it('falls back to ETH when the USDC balance drops to 0 during the review', async () => {
    listUsdc()

    renderFlow(buildSafeTx({}))
    await waitFor(() => expect(gasFeeRow()).toHaveTextContent(/ETH/))
    await pickFeesToken('USDC')
    await waitFor(() => expect(gasFeeRow()).toHaveTextContent(/0\.117\d* USDC/))

    // The background balance refresh drops USDC from the Safe.
    holding(ethBalance, usdcBalance('0'))
    act(() => refreshFlow())

    await waitFor(() => expect(gasFeeRow()).toHaveTextContent(/0\.00012 ETH/))
    expect(screen.getByTestId('gas-token-selector')).toHaveTextContent('ETH')
  })
})
