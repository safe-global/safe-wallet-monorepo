import { TokenTransferType } from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import TokenTransferFlow from '@/components/tx-flow/flows/TokenTransfer'
import CreateTokenTransfer, {
  type CreateTokenTransferProps,
} from '@/components/tx-flow/flows/TokenTransfer/CreateTokenTransfer'
import * as tokenUtils from '@/components/tx-flow/flows/TokenTransfer/utils'
import * as useHasPermission from '@/permissions/hooks/useHasPermission'
import { Permission } from '@/permissions/config'
import { fakerChecksummedAddress, render } from '@/tests/test-utils'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { TokenType } from '@safe-global/store/gateway/types'
import TxFlowProvider from '@/components/tx-flow/TxFlowProvider'
import { SafeShieldProvider } from '@/features/safe-shield/public/components/SafeShieldProvider'
import * as useBalances from '@/hooks/useBalances'
import * as useTrustedTokenBalances from '@/hooks/loadables/useTrustedTokenBalances'
import * as chainHooks from '@/hooks/useChains'
import * as payFromSafeHooks from '@/features/fee-payment/public/hooks/useResolvedGasToken'
import * as payFromSafeEnabledHooks from '@/features/fee-payment/public/hooks/useIsPayFromSafeEnabled'
import * as sharedTxHooks from '@/components/tx/shared/hooks'
import * as remoteSafeAppsHooks from '@/hooks/safe-apps/useRemoteSafeApps'
import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { faker } from '@faker-js/faker'
import { balanceBuilder, erc20TokenBuilder } from '@/tests/builders/balances'
import { http, HttpResponse } from 'msw'
import { server } from '@/tests/server'
import { AbiCoder } from 'ethers'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { safeScopeContextFor } from '@/tests/mocks/safeScope'
import type { SafeScopeContextValue } from '@safe-global/views/components/tx-flow/safe-scope/types'
import type Safe from '@safe-global/protocol-kit'
import * as txSender from '@/services/tx/tx-sender/create'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { GATEWAY_URL } from '@/config/gateway'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactElement } from 'react'

jest.mock('@/features/safe-shield/hooks/useRecipientAnalysis', () => ({
  ...jest.requireActual('@/features/safe-shield/hooks/useRecipientAnalysis'),
  useRecipientAnalysis: jest.fn(() => undefined),
}))
const useRecipientAnalysis = jest.requireMock<{ useRecipientAnalysis: jest.Mock }>(
  '@/features/safe-shield/hooks/useRecipientAnalysis',
)
jest.mock('@/features/safe-shield/hooks/useCounterpartyAnalysis', () => ({
  ...jest.requireActual('@/features/safe-shield/hooks/useCounterpartyAnalysis'),
  useCounterpartyAnalysis: jest.fn(() => ({
    recipient: [undefined, undefined, false],
    contract: [undefined, undefined, false],
    deadlock: [undefined, undefined, false],
  })),
}))
jest.mock('@/features/safe-shield/hooks/useThreatAnalysis', () => ({
  ...jest.requireActual('@/features/safe-shield/hooks/useThreatAnalysis'),
  useThreatAnalysis: jest.fn(() => [undefined, undefined, false]),
}))

jest.mock('@/components/tx-flow/actions/ExecuteThroughRole/ExecuteThroughRoleForm/hooks', () => ({
  ...jest.requireActual('@/components/tx-flow/actions/ExecuteThroughRole/ExecuteThroughRoleForm/hooks'),
  useRoles: jest.fn(() => []),
}))

jest.mock('@/features/hypernative/public/hooks/useIsHypernativeEligible', () => ({
  useIsHypernativeEligible: jest.fn(() => ({
    isHypernativeEligible: false,
    isHypernativeGuard: false,
    isAllowlistedSafe: false,
    loading: false,
  })),
}))

jest.mock('@/features/ledger/public/components/LedgerHashComparison', () => ({ __esModule: true, default: () => null }))

// Mock SpendingLimitRow with the same "Send as" label as the real component
jest.mock('@/features/spending-limits/public/components/SpendingLimitRow', () => ({
  __esModule: true,
  default: () => (
    <div data-testid="spending-limit-row">
      <label>Send as</label>
    </div>
  ),
}))

const USDC_ADDRESS = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'

const mockSanctionsOracle = () => {
  const sanctionsCheck = { done: false }
  server.use(
    http.post('https://ethereum.publicnode.com/', async ({ request }) => {
      const body = (await request.json()) as { id: number } | Array<{ id: number }>
      const answer = ({ id }: { id: number }) => ({
        jsonrpc: '2.0',
        id,
        result: AbiCoder.defaultAbiCoder().encode(['bool'], [false]),
      })
      sanctionsCheck.done = true
      return HttpResponse.json(Array.isArray(body) ? body.map(answer) : answer(body))
    }),
  )
  return sanctionsCheck
}

describe('CreateTokenTransfer', () => {
  const mockParams = {
    recipients: [
      {
        recipient: '',
        tokenAddress: ZERO_ADDRESS,
        amount: '',
      },
    ],
    type: TokenTransferType.multiSig,
  }

  const useHasPermissionSpy = jest.spyOn(useHasPermission, 'useHasPermission')
  const useRecipientAnalysisSpy = jest.spyOn(useRecipientAnalysis, 'useRecipientAnalysis')

  beforeEach(() => {
    jest.clearAllMocks()
    useHasPermissionSpy.mockReturnValue(true)
    useRecipientAnalysisSpy.mockReturnValue([undefined, undefined, false])
    jest.spyOn(payFromSafeHooks, 'useResolvedGasToken').mockReturnValue({ status: 'resolving' })
    jest.spyOn(sharedTxHooks, 'useRecommendedNonce').mockReturnValue(undefined)
  })

  const renderWithUser = (ui: ReactElement, options: Parameters<typeof render>[1] = undefined) => ({
    user: userEvent.setup(),
    ...render(ui, options),
  })

  const renderCreateTokenTransfer = (
    props: CreateTokenTransferProps = {},
    options: Parameters<typeof render>[1] = undefined,
  ) => {
    return renderWithUser(
      <SafeShieldProvider>
        <TxFlowProvider step={0} data={mockParams} prevStep={() => {}} nextStep={jest.fn()}>
          <CreateTokenTransfer {...props} />
        </TxFlowProvider>
      </SafeShieldProvider>,
      options,
    )
  }

  it('should display a token amount input', () => {
    const { getByText } = renderCreateTokenTransfer()

    expect(getByText('Amount')).toBeInTheDocument()
  })

  it('should display a recipient input', () => {
    const { getAllByText } = renderCreateTokenTransfer()

    expect(getAllByText('Recipient address')[0]).toBeInTheDocument()
  })

  // With `delayError`, react-hook-form parked the "Invalid address format" from the typed search text
  // in a form-wide timer that setValue never cancelled and that the blur of ANY field flushed.
  it('does not bring back the search-text validation error when another field blurs', async () => {
    const contact = '0x1111111111111111111111111111111111111111'
    const { getByLabelText, getByText, queryByText, getByTestId } = renderCreateTokenTransfer(
      {},
      { initialReduxState: { addressBook: { '4': { [contact]: 'E2E Contact' } } } },
    )

    // waitFor advances the fake timers, so the debounced labels settle deterministically.
    fireEvent.input(getByLabelText('Recipient address', { exact: false }), { target: { value: 'E2E' } })
    await waitFor(() => expect(getByText('Invalid address format')).toBeInTheDocument())

    fireEvent.click(getByText('E2E Contact'))
    await waitFor(() => expect(getByTestId('address-book-recipient')).toBeInTheDocument())
    await waitFor(() => expect(queryByText('Invalid address format')).not.toBeInTheDocument())

    // Real focus moves, not fireEvent.blur: React maps onBlur to focusout.
    act(() => getByTestId('token-amount-field').focus())
    act(() => getByTestId('max-btn').focus())
    // A flushed stale error lands on the next tick; the label would show it after its 500ms
    // display debounce, which is only scheduled once that first render has happened.
    act(() => jest.advanceTimersByTime(100))
    await act(async () => jest.advanceTimersByTime(1000))
    expect(queryByText('Invalid address format')).not.toBeInTheDocument()
  })

  const mockSpendingLimitToken = () => {
    jest
      .spyOn(tokenUtils, 'useTokenAmount')
      .mockReturnValue({ totalAmount: BigInt(1000), spendingLimitAmount: BigInt(500) })

    jest.spyOn(useBalances, 'default').mockReturnValue({
      balances: {
        fiatTotal: '0',
        items: [
          {
            balance: '10',
            tokenInfo: {
              address: ZERO_ADDRESS,
              decimals: 18,
              logoUri: 'someurl',
              name: 'Test token',
              symbol: 'TST',
              type: TokenType.ERC20,
            },
            fiatBalance: '10',
            fiatConversion: '1',
          },
        ],
      },
      loaded: true,
      loading: false,
      error: undefined,
    })
  }

  it('should display a type selection if a spending limit token is selected', () => {
    mockSpendingLimitToken()

    const { getByText } = renderCreateTokenTransfer()

    expect(getByText('Send as')).toBeInTheDocument()

    expect(useHasPermissionSpy).toHaveBeenCalledWith(Permission.CreateSpendingLimitTransaction)
  })

  it('should not display a type selection if user does not have `CreateSpendingLimitTransaction` permission', () => {
    useHasPermissionSpy.mockReturnValueOnce(false)
    const { queryByText } = renderCreateTokenTransfer({ txNonce: 1 })

    expect(queryByText('Send as')).not.toBeInTheDocument()
    expect(useHasPermissionSpy).toHaveBeenCalledWith(Permission.CreateSpendingLimitTransaction)
  })

  it('should not display a type selection if there is a txNonce', () => {
    mockSpendingLimitToken()

    const { queryByText } = renderCreateTokenTransfer({ txNonce: 1 })

    expect(queryByText('Send as')).not.toBeInTheDocument()
  })

  const renderInSafeScope = () => {
    jest
      .spyOn(tokenUtils, 'useTokenAmount')
      .mockReturnValue({ totalAmount: BigInt(1000), spendingLimitAmount: BigInt(500) })
    jest.spyOn(useBalances, 'default').mockReturnValue({
      balances: {
        fiatTotal: '0',
        items: [
          {
            balance: '10',
            tokenInfo: {
              address: ZERO_ADDRESS,
              decimals: 18,
              logoUri: 'someurl',
              name: 'Test token',
              symbol: 'TST',
              type: TokenType.ERC20,
            },
            fiatBalance: '10',
            fiatConversion: '1',
          },
        ],
      },
      loaded: true,
      loading: false,
      error: undefined,
    })
    const sanctionsCheck = mockSanctionsOracle()
    const scope = safeScopeContextFor({
      chainId: faker.string.numeric(5),
      safeAddress: faker.finance.ethereumAddress(),
    })

    const result = render(
      <SafeScopeContext.Provider value={scope}>
        <SafeShieldProvider>
          <TxFlowProvider step={0} data={mockParams} prevStep={() => {}} nextStep={jest.fn()}>
            <CreateTokenTransfer />
          </TxFlowProvider>
        </SafeShieldProvider>
      </SafeScopeContext.Provider>,
    )

    return { ...result, sanctionsCheck }
  }

  it('should not display a type selection in a Safe scope, whose spending limits are not loaded', () => {
    const { queryByText } = renderInSafeScope()

    expect(queryByText('Send as')).not.toBeInTheDocument()
  })

  it('should check a scoped Safe against the sanctions oracle', async () => {
    const { sanctionsCheck } = renderInSafeScope()

    await waitFor(() => expect(sanctionsCheck.done).toBe(true))
  })

  it('should preselect a specific token (USDC) when passed in data', () => {
    const mockBalances = {
      fiatTotal: '0',
      items: [
        {
          balance: '1000000000000000000',
          tokenInfo: {
            address: ZERO_ADDRESS,
            decimals: 18,
            logoUri: '',
            name: 'Ether',
            symbol: 'ETH',
            type: TokenType.NATIVE_TOKEN,
          },
          fiatBalance: '1000',
          fiatConversion: '1000',
        },
        {
          balance: '1000000000',
          tokenInfo: {
            address: USDC_ADDRESS,
            decimals: 6,
            logoUri: '',
            name: 'USD Coin',
            symbol: 'USDC',
            type: TokenType.ERC20,
          },
          fiatBalance: '1000',
          fiatConversion: '1',
        },
      ],
    }

    jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([mockBalances, undefined, false])

    jest.spyOn(useBalances, 'default').mockReturnValue({
      balances: mockBalances,
      loaded: true,
      loading: false,
      error: undefined,
    })

    const usdcParams = {
      recipients: [
        {
          recipient: '',
          tokenAddress: USDC_ADDRESS,
          amount: '',
        },
      ],
      type: TokenTransferType.multiSig,
    }

    const { getByTestId, getByText } = renderWithUser(
      <SafeShieldProvider>
        <TxFlowProvider step={0} data={usdcParams} prevStep={() => {}} nextStep={jest.fn()}>
          <CreateTokenTransfer />
        </TxFlowProvider>
      </SafeShieldProvider>,
    )

    const tokenSelector = getByTestId('token-selector')
    const input = tokenSelector.querySelector('input')

    // Check that USDC is displayed, not ETH
    expect(getByText('USD Coin')).toBeInTheDocument()
    expect(input?.value).toBe(USDC_ADDRESS)
  })

  // Test WITHOUT mocking useTrustedTokenBalances - simulates real app where balances load async
  it('should preselect USDC when balances are NOT immediately available', () => {
    // Only mock useBalances, NOT useTrustedTokenBalances
    // This simulates the real app where useTrustedTokenBalances returns empty initially
    jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([undefined, undefined, true])

    const usdcParams = {
      recipients: [
        {
          recipient: '',
          tokenAddress: USDC_ADDRESS,
          amount: '',
        },
      ],
      type: TokenTransferType.multiSig,
    }

    const { getByTestId } = renderWithUser(
      <SafeShieldProvider>
        <TxFlowProvider step={0} data={usdcParams} prevStep={() => {}} nextStep={jest.fn()}>
          <CreateTokenTransfer />
        </TxFlowProvider>
      </SafeShieldProvider>,
    )

    const tokenSelector = getByTestId('token-selector')
    const input = tokenSelector.querySelector('input')

    // The input should still have USDC address even though balances aren't loaded
    // This is the critical test - does the form preserve the token address?
    expect(input?.value).toBe(USDC_ADDRESS)
  })

  it('keeps the picked token while the balances load again', async () => {
    const eth = balanceBuilder().build()
    const usdc = balanceBuilder()
      .with({ tokenInfo: erc20TokenBuilder().with({ address: USDC_ADDRESS, name: 'USD Coin' }).build() })
      .build()
    const balances = { fiatTotal: '0', items: [eth, usdc] }
    const trustedBalances = jest
      .spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances')
      .mockReturnValue([balances, undefined, false])
    const flow = (
      <SafeShieldProvider>
        <TxFlowProvider step={0} data={mockParams} prevStep={() => {}} nextStep={jest.fn()}>
          <CreateTokenTransfer />
        </TxFlowProvider>
      </SafeShieldProvider>
    )
    const { user, getByTestId, findByRole, rerender } = renderWithUser(flow)
    await user.click(within(getByTestId('token-selector')).getByRole('combobox'))
    await user.click(await findByRole('option', { name: /USD Coin/ }))

    trustedBalances.mockReturnValue([undefined, undefined, true])
    rerender(flow)
    trustedBalances.mockReturnValue([balances, undefined, false])
    rerender(flow)

    expect(getByTestId('token-selector').querySelector('input')?.value).toBe(USDC_ADDRESS)
  })

  // Test exactly how SendButton opens the flow - only tokenAddress is passed
  it('should preselect token when opened from SendButton (only tokenAddress passed)', () => {
    const mockBalances = {
      fiatTotal: '0',
      items: [
        {
          balance: '1000000000000000000',
          tokenInfo: {
            address: ZERO_ADDRESS,
            decimals: 18,
            logoUri: '',
            name: 'Ether',
            symbol: 'ETH',
            type: TokenType.NATIVE_TOKEN,
          },
          fiatBalance: '1000',
          fiatConversion: '1000',
        },
        {
          balance: '1000000000',
          tokenInfo: {
            address: USDC_ADDRESS,
            decimals: 6,
            logoUri: '',
            name: 'USD Coin',
            symbol: 'USDC',
            type: TokenType.ERC20,
          },
          fiatBalance: '1000',
          fiatConversion: '1',
        },
      ],
    }

    jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([mockBalances, undefined, false])
    jest.spyOn(useBalances, 'default').mockReturnValue({
      balances: mockBalances,
      loaded: true,
      loading: false,
      error: undefined,
    })

    // This is EXACTLY what SendButton passes - only tokenAddress, no recipient or amount
    // SendButton: setTxFlow(<TokenTransferFlow recipients={[{ tokenAddress: tokenInfo.address }]} />)
    const { getByTestId, getByText } = renderWithUser(
      <SafeShieldProvider>
        <TokenTransferFlow recipients={[{ tokenAddress: USDC_ADDRESS }]} />
      </SafeShieldProvider>,
    )

    const tokenSelector = getByTestId('token-selector')
    const input = tokenSelector.querySelector('input')

    // USDC should be preselected
    expect(getByText('USD Coin')).toBeInTheDocument()
    expect(input?.value).toBe(USDC_ADDRESS)
  })

  // Test for spending-limit-only user
  it('should preselect passed token for spending-limit-only user (NOT override to first balance)', () => {
    const mockBalances = {
      fiatTotal: '0',
      items: [
        {
          balance: '1000000000000000000',
          tokenInfo: {
            address: ZERO_ADDRESS,
            decimals: 18,
            logoUri: '',
            name: 'Ether',
            symbol: 'ETH',
            type: TokenType.NATIVE_TOKEN,
          },
          fiatBalance: '1000',
          fiatConversion: '1000',
        },
        {
          balance: '1000000000',
          tokenInfo: {
            address: USDC_ADDRESS,
            decimals: 6,
            logoUri: '',
            name: 'USD Coin',
            symbol: 'USDC',
            type: TokenType.ERC20,
          },
          fiatBalance: '1000',
          fiatConversion: '1',
        },
      ],
    }

    jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([mockBalances, undefined, false])
    jest.spyOn(useBalances, 'default').mockReturnValue({
      balances: mockBalances,
      loaded: true,
      loading: false,
      error: undefined,
    })

    // Simulate spending-limit-only user: canCreateSpendingLimitTx=true, canCreateStandardTx=false
    useHasPermissionSpy.mockImplementation((...args) => {
      const permission = args[0] as Permission
      if (permission === Permission.CreateTransaction) return false
      if (permission === Permission.CreateSpendingLimitTransaction) return true
      return true
    })

    const { getByTestId } = renderWithUser(
      <SafeShieldProvider>
        <TokenTransferFlow recipients={[{ tokenAddress: USDC_ADDRESS }]} />
      </SafeShieldProvider>,
    )

    const tokenSelector = getByTestId('token-selector')
    const input = tokenSelector.querySelector('input')

    // USDC should be preselected (not ETH which is balancesItems[0])
    expect(input?.value).toBe(USDC_ADDRESS)
  })

  describe('Pay from Safe fee banner', () => {
    const useHasFeatureSpy = jest.spyOn(chainHooks, 'useHasFeature')
    // Pay from Safe follows the chain's relayer, not a feature flag
    const isPayFromSafeEnabledSpy = jest.spyOn(payFromSafeEnabledHooks, 'useIsPayFromSafeEnabled')
    const useResolvedGasTokenSpy = jest.spyOn(payFromSafeHooks, 'useResolvedGasToken')

    const mockResolvedToSentToken = () =>
      useResolvedGasTokenSpy.mockImplementation(
        (sent?: string) => ({ status: 'resolved', address: sent ?? ZERO_ADDRESS }) as never,
      )

    const mockBalancesForPayFromSafe = () => {
      const balances = {
        fiatTotal: '0',
        items: [
          {
            balance: '1000000000000000000',
            tokenInfo: {
              address: ZERO_ADDRESS,
              decimals: 18,
              logoUri: '',
              name: 'Ether',
              symbol: 'ETH',
              type: TokenType.NATIVE_TOKEN,
            },
            fiatBalance: '1000',
            fiatConversion: '1000',
          },
        ],
      }

      jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([balances, undefined, false])
      jest.spyOn(useBalances, 'default').mockReturnValue({
        balances,
        loaded: true,
        loading: false,
        error: undefined,
      })
    }

    it('shows fee banner after MAX click when resolved gas token equals sent token', async () => {
      useHasFeatureSpy.mockImplementation(() => true)
      isPayFromSafeEnabledSpy.mockReturnValue(true)
      mockBalancesForPayFromSafe()
      mockResolvedToSentToken()

      const { user, getByTestId, queryByTestId } = renderCreateTokenTransfer()

      expect(queryByTestId('pay-from-safe-fee-banner')).not.toBeInTheDocument()

      await user.click(getByTestId('max-btn'))

      await waitFor(() => {
        expect(getByTestId('pay-from-safe-fee-banner')).toBeInTheDocument()
      })
    })

    it('does not show fee banner when Pay from Safe is disabled', async () => {
      useHasFeatureSpy.mockImplementation(() => false)
      isPayFromSafeEnabledSpy.mockReturnValue(false)
      mockBalancesForPayFromSafe()

      const { user, getByTestId, queryByTestId } = renderCreateTokenTransfer()

      await user.click(getByTestId('max-btn'))

      expect(queryByTestId('pay-from-safe-fee-banner')).not.toBeInTheDocument()
    })

    it('does not show fee banner when resolved gas token differs from sent token', async () => {
      useHasFeatureSpy.mockImplementation(() => true)
      isPayFromSafeEnabledSpy.mockReturnValue(true)
      mockBalancesForPayFromSafe()
      // Resolve to a different address → sent ≠ fee → banner should stay hidden even after MAX
      useResolvedGasTokenSpy.mockReturnValue({
        status: 'resolved',
        address: '0x1111111111111111111111111111111111111111',
      } as never)

      const { user, getByTestId, queryByTestId } = renderCreateTokenTransfer()

      await user.click(getByTestId('max-btn'))

      expect(queryByTestId('pay-from-safe-fee-banner')).not.toBeInTheDocument()
    })

    it('dismisses fee banner on close button click', async () => {
      useHasFeatureSpy.mockImplementation(() => true)
      isPayFromSafeEnabledSpy.mockReturnValue(true)
      mockBalancesForPayFromSafe()
      mockResolvedToSentToken()

      const { user, getByTestId, queryByTestId, getByLabelText } = renderCreateTokenTransfer()

      await user.click(getByTestId('max-btn'))

      await waitFor(() => {
        expect(getByTestId('pay-from-safe-fee-banner')).toBeInTheDocument()
      })

      await user.click(getByLabelText('Dismiss fee banner'))

      expect(queryByTestId('pay-from-safe-fee-banner')).not.toBeInTheDocument()
    })

    // The fee banner renders as an info alert, not the plain default
    it('renders the fee banner with the info alert styling, not the plain default alert', async () => {
      useHasFeatureSpy.mockImplementation(() => true)
      isPayFromSafeEnabledSpy.mockReturnValue(true)
      mockBalancesForPayFromSafe()
      mockResolvedToSentToken()

      const { user, getByTestId } = renderCreateTokenTransfer()

      await user.click(getByTestId('max-btn'))

      await waitFor(() => {
        expect(getByTestId('pay-from-safe-fee-banner')).toBeInTheDocument()
      })

      expect(getByTestId('pay-from-safe-fee-banner')).toHaveClass(
        'bg-[var(--color-info-background)]',
        'text-foreground',
        'border-transparent',
      )
    })

    it('renders the standard info icon inside the fee banner', async () => {
      useHasFeatureSpy.mockImplementation(() => true)
      isPayFromSafeEnabledSpy.mockReturnValue(true)
      mockBalancesForPayFromSafe()
      mockResolvedToSentToken()

      const { user, getByTestId } = renderCreateTokenTransfer()

      await user.click(getByTestId('max-btn'))

      await waitFor(() => {
        expect(getByTestId('pay-from-safe-fee-banner')).toBeInTheDocument()
      })

      expect(getByTestId('pay-from-safe-fee-banner').querySelector('svg.lucide-info')).toBeInTheDocument()
    })
  })

  // The CSV airdrop hint renders as an info alert, not the plain default
  describe('CSV airdrop hint', () => {
    const useHasFeatureSpy = jest.spyOn(chainHooks, 'useHasFeature')
    const useRemoteSafeAppsSpy = jest.spyOn(remoteSafeAppsHooks, 'useRemoteSafeApps')

    const csvApp: SafeApp = {
      id: 1,
      name: 'CSV Airdrop',
      url: 'https://example.com/csv-airdrop',
      description: '',
      chainIds: [],
      accessControl: { type: 'NO_RESTRICTIONS' },
      tags: [],
      features: [],
      socialProfiles: [],
      featured: false,
    }

    beforeEach(() => {
      useHasFeatureSpy.mockImplementation((feature) => feature === FEATURES.MASS_PAYOUTS)
      useRemoteSafeAppsSpy.mockReturnValue([[csvApp], undefined, false])
    })

    it('shows the CSV hint as an info alert after adding a second recipient', async () => {
      const { user, getByTestId } = renderCreateTokenTransfer()

      await user.click(getByTestId('add-recipient-btn'))

      const csvHint = getByTestId('csv-airdrop-hint')
      expect(csvHint).toBeInTheDocument()
      expect(csvHint).toHaveClass('bg-[var(--color-info-background)]', 'text-foreground', 'border-transparent')
    })

    it('renders the standard info icon inside the CSV hint', async () => {
      const { user, getByTestId } = renderCreateTokenTransfer()

      await user.click(getByTestId('add-recipient-btn'))

      expect(getByTestId('csv-airdrop-hint').querySelector('svg.lucide-info')).toBeInTheDocument()
    })

    it('dismisses the CSV hint on close button click', async () => {
      const { user, getByTestId, queryByTestId, getByLabelText } = renderCreateTokenTransfer()

      await user.click(getByTestId('add-recipient-btn'))
      expect(getByTestId('csv-airdrop-hint')).toBeInTheDocument()

      await user.click(getByLabelText('close'))

      expect(queryByTestId('csv-airdrop-hint')).not.toBeInTheDocument()
    })

    it('renders the standard warning icon on the max-recipients-reached alert', async () => {
      const { user, getByTestId } = renderCreateTokenTransfer()

      // MAX_RECIPIENTS is 5 — starting from 1 recipient, 4 more clicks fills the cap.
      for (let i = 0; i < 4; i++) {
        await user.click(getByTestId('add-recipient-btn'))
      }

      const maxReached = getByTestId('max-recipients-reached')
      expect(maxReached).toBeInTheDocument()
      expect(maxReached.querySelector('svg.lucide-triangle-alert')).toBeInTheDocument()
    })

    it('renders the max-recipients-reached alert filled (tinted background, no border)', async () => {
      const { user, getByTestId } = renderCreateTokenTransfer()

      for (let i = 0; i < 4; i++) {
        await user.click(getByTestId('add-recipient-btn'))
      }

      const maxReached = getByTestId('max-recipients-reached')
      expect(maxReached).toHaveClass('bg-warning-subtle', 'border-transparent', 'text-foreground')
      expect(maxReached).not.toHaveClass('bg-card')
    })

    const addRecipients = async (user: UserEvent, getByTestId: (id: string) => HTMLElement, count: number) => {
      for (let i = 0; i < count; i++) {
        await user.click(getByTestId('add-recipient-btn'))
      }
    }

    it('recommends CSV Airdrop for more than 5 recipients once a second recipient is added', async () => {
      const { user, getByTestId } = renderCreateTokenTransfer()

      await addRecipients(user, getByTestId, 1)

      expect(getByTestId('csv-airdrop-hint')).toHaveTextContent(
        'If you want to add more than 5 recipients, use CSV Airdrop',
      )
    })

    it('recommends CSV Airdrop when no more recipients can be added', async () => {
      const { user, getByTestId } = renderCreateTokenTransfer()

      await addRecipients(user, getByTestId, 4)

      expect(getByTestId('max-recipients-reached')).toHaveTextContent(
        /No more recipients can be added\.\s*Please use CSV Airdrop/,
      )
    })

    it.each([
      ['the hint', 1, 'csv-airdrop-hint'],
      ['the max recipients alert', 4, 'max-recipients-reached'],
    ])('opens the CSV Airdrop app from %s', async (_, added, alertTestId) => {
      const { user, getByTestId } = renderCreateTokenTransfer()
      await addRecipients(user, getByTestId, added)

      await user.click(within(getByTestId(alertTestId)).getByRole('button', { name: 'CSV Airdrop' }))

      expect(getByTestId('csvairdrop-dialog')).toHaveTextContent('Use CSV Airdrop')
      expect(getByTestId('open-app-btn')).toHaveAttribute(
        'href',
        expect.stringContaining(encodeURIComponent(csvApp.url)),
      )
    })

    it('does not recommend CSV Airdrop when the chain has no CSV Airdrop app', async () => {
      useRemoteSafeAppsSpy.mockReturnValue([[], undefined, false])
      const { user, getByTestId, queryByTestId, queryByText } = renderCreateTokenTransfer()

      await addRecipients(user, getByTestId, 4)

      expect(queryByTestId('csv-airdrop-hint')).not.toBeInTheDocument()
      expect(getByTestId('max-recipients-reached')).toHaveTextContent('No more recipients can be added.')
      expect(queryByText('CSV Airdrop')).not.toBeInTheDocument()
    })
  })

  describe('Insufficient balance alert', () => {
    const useHasFeatureSpy = jest.spyOn(chainHooks, 'useHasFeature')

    beforeEach(() => {
      useHasFeatureSpy.mockImplementation((feature) => feature === FEATURES.MASS_PAYOUTS)

      const balances = {
        fiatTotal: '0',
        items: [
          {
            balance: '1000000', // 1 USDC
            tokenInfo: {
              address: USDC_ADDRESS,
              decimals: 6,
              logoUri: '',
              name: 'USD Coin',
              symbol: 'USDC',
              type: TokenType.ERC20,
            },
            fiatBalance: '1',
            fiatConversion: '1',
          },
        ],
      }

      jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([balances, undefined, false])
      jest.spyOn(useBalances, 'default').mockReturnValue({
        balances,
        loaded: true,
        loading: false,
        error: undefined,
      })
      // `should display a type selection...` mocks useTokenAmount without restoring it — re-mock
      // here so this describe is immune to run order.
      jest.spyOn(tokenUtils, 'useTokenAmount').mockImplementation((selectedToken) => ({
        totalAmount: BigInt(selectedToken?.balance || 0),
        spendingLimitAmount: 0n,
      }))
    })

    it('renders the standard destructive icon once the assigned total exceeds the balance', async () => {
      const twoRecipientParams = {
        recipients: [
          { recipient: '', tokenAddress: USDC_ADDRESS, amount: '' },
          { recipient: '', tokenAddress: USDC_ADDRESS, amount: '' },
        ],
        type: TokenTransferType.multiSig,
      }

      const { getByTestId, getAllByTestId } = renderWithUser(
        <SafeShieldProvider>
          <TxFlowProvider step={0} data={twoRecipientParams} prevStep={() => {}} nextStep={jest.fn()}>
            <CreateTokenTransfer />
          </TxFlowProvider>
        </SafeShieldProvider>,
      )

      const amountFields = getAllByTestId('token-amount-field')
      // 0.6 + 0.6 USDC assigned against a 1 USDC balance — sum exceeds what's available.
      fireEvent.change(amountFields[0], { target: { value: '0.6' } })
      fireEvent.change(amountFields[1], { target: { value: '0.6' } })

      await waitFor(() => {
        expect(getByTestId('insufficient-balance-error')).toBeInTheDocument()
      })

      expect(getByTestId('insufficient-balance-error').querySelector('svg.lucide-circle-alert')).toBeInTheDocument()
    })

    it('renders the insufficient-balance alert filled (tinted background, no border)', async () => {
      const twoRecipientParams = {
        recipients: [
          { recipient: '', tokenAddress: USDC_ADDRESS, amount: '' },
          { recipient: '', tokenAddress: USDC_ADDRESS, amount: '' },
        ],
        type: TokenTransferType.multiSig,
      }

      const { getByTestId, getAllByTestId } = renderWithUser(
        <SafeShieldProvider>
          <TxFlowProvider step={0} data={twoRecipientParams} prevStep={() => {}} nextStep={jest.fn()}>
            <CreateTokenTransfer />
          </TxFlowProvider>
        </SafeShieldProvider>,
      )

      const amountFields = getAllByTestId('token-amount-field')
      fireEvent.change(amountFields[0], { target: { value: '0.6' } })
      fireEvent.change(amountFields[1], { target: { value: '0.6' } })

      await waitFor(() => {
        expect(getByTestId('insufficient-balance-error')).toBeInTheDocument()
      })

      const alert = getByTestId('insufficient-balance-error')
      expect(alert).toHaveClass('bg-error-subtle', 'border-transparent', 'text-foreground')
      expect(alert).not.toHaveClass('bg-card')
    })
  })

  describe('Max with a spending limit', () => {
    const TEN_USDC = '10000000'

    const givenSpendingLimitLeft = (amount: bigint) => {
      const balances = {
        fiatTotal: '0',
        items: [
          {
            balance: TEN_USDC,
            tokenInfo: {
              address: USDC_ADDRESS,
              decimals: 6,
              logoUri: '',
              name: 'USD Coin',
              symbol: 'USDC',
              type: TokenType.ERC20,
            },
            fiatBalance: '10',
            fiatConversion: '1',
          },
        ],
      }

      jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([balances, undefined, false])
      jest.spyOn(useBalances, 'default').mockReturnValue({ balances, loaded: true, loading: false, error: undefined })
      jest.spyOn(tokenUtils, 'useTokenAmount').mockImplementation((selectedToken) => ({
        totalAmount: BigInt(selectedToken?.balance || 0),
        spendingLimitAmount: amount,
      }))
    }

    const clickMax = async (type: TokenTransferType) => {
      const data = { recipients: [{ recipient: '', tokenAddress: USDC_ADDRESS, amount: '' }], type }
      const { user, getByTestId } = renderWithUser(
        <SafeShieldProvider>
          <TxFlowProvider step={0} data={data} prevStep={() => {}} nextStep={jest.fn()}>
            <CreateTokenTransfer />
          </TxFlowProvider>
        </SafeShieldProvider>,
      )

      await user.click(getByTestId('max-btn'))
      return getByTestId('token-amount-field')
    }

    it('fills in the amount left on the spending limit for a spending limit transaction', async () => {
      givenSpendingLimitLeft(2_500_000n)

      const amountField = await clickMax(TokenTransferType.spendingLimit)

      await waitFor(() => expect(amountField).toHaveValue('2.5'))
    })

    it('fills in the whole balance for a standard transaction', async () => {
      givenSpendingLimitLeft(2_500_000n)

      const amountField = await clickMax(TokenTransferType.multiSig)

      await waitFor(() => expect(amountField).toHaveValue('10'))
    })

    it('fills in the balance when the spending limit is larger than the balance', async () => {
      givenSpendingLimitLeft(50_000_000n)

      const amountField = await clickMax(TokenTransferType.spendingLimit)

      await waitFor(() => expect(amountField).toHaveValue('10'))
    })
  })

  describe('Mass payout recipients', () => {
    const useHasFeatureSpy = jest.spyOn(chainHooks, 'useHasFeature')
    const ONE_ETH = '1000000000000000000'

    const givenMassPayouts = (enabled: boolean) => {
      useHasFeatureSpy.mockImplementation((feature) => enabled && feature === FEATURES.MASS_PAYOUTS)
    }

    const renderForm = (type = TokenTransferType.multiSig) => {
      const data = { recipients: [{ recipient: '', tokenAddress: ZERO_ADDRESS, amount: '' }], type }
      return renderWithUser(
        <SafeShieldProvider>
          <TxFlowProvider step={0} data={data} prevStep={() => {}} nextStep={jest.fn()}>
            <CreateTokenTransfer />
          </TxFlowProvider>
        </SafeShieldProvider>,
      )
    }

    beforeEach(() => {
      givenMassPayouts(true)

      const balances = {
        fiatTotal: '0',
        items: [
          {
            balance: ONE_ETH,
            tokenInfo: {
              address: ZERO_ADDRESS,
              decimals: 18,
              logoUri: '',
              name: 'Ether',
              symbol: 'ETH',
              type: TokenType.NATIVE_TOKEN,
            },
            fiatBalance: '1000',
            fiatConversion: '1000',
          },
        ],
      }

      jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([balances, undefined, false])
      jest.spyOn(useBalances, 'default').mockReturnValue({ balances, loaded: true, loading: false, error: undefined })
      jest.spyOn(tokenUtils, 'useTokenAmount').mockImplementation((selectedToken) => ({
        totalAmount: BigInt(selectedToken?.balance || 0),
        spendingLimitAmount: 0n,
      }))
    })

    it('offers to add a recipient when mass payouts are enabled', () => {
      const { getByTestId } = renderForm()

      expect(getByTestId('add-recipient-btn')).toBeEnabled()
      expect(getByTestId('recipients-count')).toHaveTextContent('1/5')
    })

    it('does not offer to add a recipient when mass payouts are disabled', () => {
      givenMassPayouts(false)

      const { queryByTestId } = renderForm()

      expect(queryByTestId('add-recipient-btn')).not.toBeInTheDocument()
    })

    it('does not offer to add a recipient for a spending limit transaction', () => {
      const { queryByTestId } = renderForm(TokenTransferType.spendingLimit)

      expect(queryByTestId('add-recipient-btn')).not.toBeInTheDocument()
    })

    it('stops at 5 recipients', async () => {
      const { user, getByTestId, getAllByTestId } = renderForm()

      for (let i = 0; i < 4; i++) {
        await user.click(getByTestId('add-recipient-btn'))
      }

      expect(getAllByTestId('token-amount-field')).toHaveLength(5)
      expect(getByTestId('recipients-count')).toHaveTextContent('5/5')
      expect(getByTestId('add-recipient-btn')).toBeDisabled()
    })

    it('removes a recipient', async () => {
      const { user, getByTestId, getAllByTestId } = renderForm()

      await user.click(getByTestId('add-recipient-btn'))
      expect(getByTestId('recipients-count')).toHaveTextContent('2/5')

      await user.click(getAllByTestId('remove-recipient-btn')[0])

      expect(getAllByTestId('token-amount-field')).toHaveLength(1)
      expect(getByTestId('recipients-count')).toHaveTextContent('1/5')
    })

    it('fills in the whole balance when Max is clicked for the second recipient', async () => {
      const { user, getByTestId, getAllByTestId } = renderForm()

      await user.click(getByTestId('add-recipient-btn'))
      await user.click(getAllByTestId('max-btn')[1])

      await waitFor(() => expect(getAllByTestId('token-amount-field')[1]).toHaveValue('1'))
    })

    it('marks every recipient and the form as insufficient when two recipients send the whole balance', async () => {
      const { user, getByTestId, getAllByTestId, getAllByText } = renderForm()

      await user.click(getByTestId('add-recipient-btn'))
      await user.click(getAllByTestId('max-btn')[0])
      await user.click(getAllByTestId('max-btn')[1])

      await waitFor(() => expect(getByTestId('insufficient-balance-error')).toBeInTheDocument())
      await waitFor(() => expect(getAllByText('Insufficient funds')).toHaveLength(2))
    })
  })

  describe('Safe Shield draft in a Safe scope', () => {
    const CHAIN_ID = '11155111'
    const POLYGON_AND_SEPOLIA_GUARD = '0x4d1fB05cc9bcd31cCA651B2833b4E71229c31d1f'
    const balance = balanceBuilder().build()
    const createMultiSendCallOnlyTxSpy = jest.spyOn(txSender, 'createMultiSendCallOnlyTx')

    const guardedScope = (
      sdk?: Safe,
      { chainId = CHAIN_ID, guard = getPolicyGuardAddress(CHAIN_ID) ?? '' } = {},
    ): SafeScopeContextValue => {
      const context = safeScopeContextFor({ chainId, safeAddress: fakerChecksummedAddress() })
      const safe = extendedSafeInfoBuilder()
        .with({ chainId, guard: { value: guard } })
        .build()
      return { ...context, scope: context.scope && { ...context.scope, safe, sdk } }
    }

    const renderTransferInScope = (scope: SafeScopeContextValue) => {
      const transfer = {
        recipients: [{ recipient: fakerChecksummedAddress(), tokenAddress: balance.tokenInfo.address, amount: '1' }],
        type: TokenTransferType.multiSig,
      }
      render(
        <SafeScopeContext.Provider value={scope}>
          <SafeShieldProvider>
            <TxFlowProvider step={0} data={transfer} prevStep={() => {}} nextStep={jest.fn()}>
              <CreateTokenTransfer />
            </TxFlowProvider>
          </SafeShieldProvider>
        </SafeScopeContext.Provider>,
      )
    }

    beforeEach(() => {
      jest
        .spyOn(chainHooks, 'useHasFeature')
        .mockImplementation((feature) => feature === FEATURES.POLICY_RECIPIENT_ALLOWLIST)
      jest
        .spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances')
        .mockReturnValue([{ fiatTotal: '0', items: [balance] }, undefined, false])
      createMultiSendCallOnlyTxSpy.mockResolvedValue(safeTxBuilder().build())
      mockSanctionsOracle()
      server.use(
        http.get(`${GATEWAY_URL}/v2/chains/:chainId/delegates`, () =>
          HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
        ),
      )
    })

    it('should, when the scoped Safe is behind the policy guard, build the draft with the scope', async () => {
      const scope = guardedScope({} as Safe)

      renderTransferInScope(scope)

      await waitFor(() =>
        expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(
          [expect.objectContaining({ to: balance.tokenInfo.address })],
          scope.scope,
        ),
      )
    })

    it('should, when the scoped Safe has a policy guard of other chains only, not build the draft', async () => {
      renderTransferInScope(guardedScope({} as Safe, { chainId: '1', guard: POLYGON_AND_SEPOLIA_GUARD }))

      await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

      expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
    })

    it('should, while the scoped Safe SDK loads, not build the draft', async () => {
      renderTransferInScope(guardedScope())

      await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

      expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
    })
  })
})
