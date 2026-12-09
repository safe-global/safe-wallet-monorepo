import type { Relay } from '@safe-global/store/gateway/AUTO_GENERATED/relay'
import { type AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { createMockSafeTransaction } from '@/tests/transactions'
import { OperationType } from '@safe-global/types-kit'
import { type ReactElement } from 'react'
import { faker } from '@faker-js/faker'
import { ExecuteForm } from '../ExecuteForm'
import { RelaySimulationError } from '@safe-global/utils/services/relayErrors'
import { QuotaExceededError } from '@safe-global/utils/services/quotaErrors'
import type { GasPaymentOptions } from '@/hooks/useGasPaymentOptions'
import type { SponsoredOffer } from '@/utils/gasPayment'
import type { FeePayerView } from '@/features/fee-payment/public/types'
import * as useGasLimit from '@/hooks/useGasLimit'
import * as useIsValidExecution from '@/hooks/useIsValidExecution'
import * as walletCanPay from '@/hooks/useWalletCanPay'
import * as useValidateTxData from '@/hooks/useValidateTxData'
import { render } from '@/tests/test-utils'
import { fireEvent, waitFor } from '@testing-library/react'
import type {
  RecipientAnalysisResults,
  ContractAnalysisResults,
  DeadlockAnalysisResults,
  ThreatAnalysisResults,
} from '@safe-global/utils/features/safe-shield/types'
import { TxModalContext } from '@/components/tx-flow'
import { NestedTxSuccessScreenFlow } from '@/components/tx-flow/flows/NestedTxSuccessScreenFlow'
import { SuccessScreenFlow } from '@/components/tx-flow/flows/SuccessScreenFlow'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { TxFlowContext, initialContext } from '@/components/tx-flow/TxFlowProvider'

jest.mock('@/hooks/useGasPrice', () => ({ __esModule: true, default: jest.fn(() => [undefined, undefined, false]) }))
jest.mock('@/hooks/useGasLimit', () => ({
  __esModule: true,
  default: jest.fn(() => ({ gasLimit: undefined, gasLimitError: undefined, gasLimitLoading: false })),
}))
jest.mock('@/hooks/useIsValidExecution', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    isValidExecution: undefined,
    executionValidationError: undefined,
    isValidExecutionLoading: false,
  })),
}))

const mockUseGasPaymentOptions = jest.fn<GasPaymentOptions, []>()
// The fee card feeds Safe Shield the payload it simulates; the form is tested without the provider.
jest.mock('@/features/safe-shield/public/hooks/useSafeShield', () => ({
  ...jest.requireActual('@/features/safe-shield/public/hooks/useSafeShield'),
  useSafeShieldForTxData: jest.fn(),
}))

jest.mock('@/hooks/useGasPaymentOptions', () => ({
  useGasPaymentOptions: () => mockUseGasPaymentOptions(),
}))

// The fee card stub exposes the view it was given, so tests can read who the form decided pays.
jest.mock('@/features/fee-payment/public/components/GasPayerSelector', () => ({
  __esModule: true,
  default: ({
    selection,
    gasFeeDetails,
  }: {
    selection: { view: FeePayerView | null }
    gasFeeDetails?: { mode: string }
  }) =>
    selection.view && (
      <div
        data-testid="gas-payer-selector"
        data-payer={JSON.stringify(selection.view.payer)}
        data-gas-details={gasFeeDetails?.mode}
      />
    ),
}))
jest.mock('@/features/no-fee-campaign/public/components/GasTooHighBanner', () => ({
  __esModule: true,
  default: () => <div data-testid="gas-too-high-banner" />,
}))

// Lets a test take the view away, which is how the form sees an unavailable Fees card.
const mockFeeCardUnavailable = { current: false }
// Lets a test say the Safe cannot cover the fee it was signed to pay.
const mockSafeCannotCoverFee = { current: false }
jest.mock('@/features/fee-payment/public/hooks/useGasPayerSelection', () => {
  const actual = jest.requireActual('@/features/fee-payment/public/hooks/useGasPayerSelection')
  return {
    ...actual,
    useGasPayerSelection: (...args: Parameters<typeof actual.useGasPayerSelection>) => {
      const selection = actual.useGasPayerSelection(...args)
      const withFee = mockSafeCannotCoverFee.current ? { ...selection, safeCannotCoverFee: true } : selection
      return mockFeeCardUnavailable.current ? { ...withFee, view: null } : withFee
    },
  }
})

const SPACE_ID = faker.string.uuid()
const dailyOffer: SponsoredOffer = {
  option: 'FREE_DAILY_LIMIT',
  disabledReason: null,
  relays: { remaining: 3, limit: 5 },
  isPro: false,
}
const subscriptionOffer: SponsoredOffer = {
  option: 'SUBSCRIPTION',
  disabledReason: null,
  spaceId: SPACE_ID,
  left: 10,
  meter: { used: 40, quota: 50, resetsAt: '2026-11-01T00:00:00.000Z' },
}
const exhaustedSubscriptionOffer: SponsoredOffer = {
  ...subscriptionOffer,
  disabledReason: 'LIMIT_REACHED',
  left: 0,
  meter: { used: 50, quota: 50, resetsAt: '2026-11-01T00:00:00.000Z' },
}

const mockExclude = jest.fn()
const gasPaymentOptions = (overrides: Partial<GasPaymentOptions> = {}): GasPaymentOptions => ({
  offer: null,
  showsProUpsell: false,
  exclude: mockExclude,
  ...overrides,
})

// We assume that CheckWallet always returns true
jest.mock('@/components/common/CheckWallet', () => ({
  __esModule: true,
  default({ children }: { children: (ok: boolean) => ReactElement }) {
    return children(true)
  },
}))

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
const mockUseSafeScope = useSafeScope as jest.MockedFunction<typeof useSafeScope>

describe('ExecuteForm', () => {
  const safeTransaction = createMockSafeTransaction({
    to: '0x1',
    data: '0x',
    operation: OperationType.Call,
  })

  const defaultProps = {
    onSubmit: jest.fn(),
    isOwner: true,
    txId: '0x123123',
    isExecutionLoop: false,
    relays: [undefined, undefined, false] as AsyncResult<Relay>,
    txActions: {
      proposeTx: jest.fn(),
      signTx: jest.fn(),
      executeTx: jest.fn(),
      signProposerTx: jest.fn(),
    },
    txSecurity: {
      setRecipientAddresses: jest.fn(),
      setPoisoningAddresses: jest.fn(),
      setSafeTx: jest.fn(),
      setDraftTx: jest.fn(),
      guardCheck: { isAllowed: false },
      recipient: [undefined, undefined, false] as AsyncResult<RecipientAnalysisResults>,
      contract: [undefined, undefined, false] as AsyncResult<ContractAnalysisResults>,
      threat: [undefined, undefined, false] as AsyncResult<ThreatAnalysisResults>,
      deadlock: [undefined, undefined, false] as AsyncResult<DeadlockAnalysisResults>,
      nestedThreat: [undefined, undefined, false] as AsyncResult<ThreatAnalysisResults>,
      isNested: false,
      needsRiskConfirmation: false,
      isRiskConfirmed: false,
      setIsRiskConfirmed: jest.fn(),
      safeAnalysis: null,
      addToTrustedList: jest.fn(),
      hasProFeatures: true,
      isSafePro: true,
      isOffchainMessage: false,
    },
    options: [
      { id: 'execute', label: 'Execute' },
      { id: 'sign', label: 'Sign' },
    ],
    onChange: jest.fn(),
    slotId: 'execute',
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions())
    mockSafeCannotCoverFee.current = false
    jest.spyOn(walletCanPay, 'default').mockReturnValue(true)

    jest.spyOn(useValidateTxData, 'useValidateTxData').mockReturnValue([undefined, undefined, false])
    mockUseSafeScope.mockReturnValue(undefined)
  })

  it('shows the gas settings inside the Fees card instead of the Estimated fee block', () => {
    const { getByTestId, queryByText } = render(<ExecuteForm {...defaultProps} safeTx={safeTransaction} />)

    expect(getByTestId('gas-payer-selector')).toHaveAttribute('data-gas-details', 'edit')
    expect(queryByText('Estimated fee')).not.toBeInTheDocument()
  })

  it('keeps the Estimated fee block when the Fees card is not available', () => {
    mockFeeCardUnavailable.current = true

    const { getByText, queryByTestId } = render(<ExecuteForm {...defaultProps} />)

    expect(getByText('Estimated fee')).toBeInTheDocument()
    expect(queryByTestId('gas-payer-selector')).not.toBeInTheDocument()
    mockFeeCardUnavailable.current = false
  })

  it('renders a secondary action before the submit button when one is passed', () => {
    const { getByTestId, queryByTestId } = render(
      <ExecuteForm {...defaultProps} secondaryAction={<button data-testid="secondary-action">Later</button>} />,
    )

    const secondary = getByTestId('secondary-action')
    const submit = getByTestId('combo-submit-execute')

    expect(secondary.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(queryByTestId('secondary-action')?.closest('.txCardActions')).toHaveClass('[&>div]:justify-between')
  })

  it('shows a non-owner error if the transaction still needs signatures and its not an owner', () => {
    const { getByText } = render(<ExecuteForm {...defaultProps} isOwner={false} onlyExecute={false} />)

    expect(
      getByText("You are currently not a signer of this Safe account and won't be able to submit this transaction."),
    ).toBeInTheDocument()
  })

  it('does not show a non-owner error if the transaction is fully signed and its not an owner', () => {
    const { queryByText } = render(<ExecuteForm {...defaultProps} isOwner={false} onlyExecute={true} />)

    expect(
      queryByText("You are currently not a signer of this Safe account and won't be able to submit this transaction."),
    ).not.toBeInTheDocument()
  })

  it('shows an error if the same safe tries to execute', () => {
    const { getByText } = render(<ExecuteForm {...defaultProps} isExecutionLoop={true} />)

    expect(
      getByText('Cannot execute a transaction from the Safe account itself, please connect a different account.'),
    ).toBeInTheDocument()
  })

  it('shows an error if the connected wallet has insufficient funds and no sponsored option is offered', () => {
    jest.spyOn(walletCanPay, 'default').mockReturnValue(false)

    const { getByText } = render(<ExecuteForm {...defaultProps} />)

    expect(
      getByText("Your connected wallet doesn't have enough funds to execute this transaction."),
    ).toBeInTheDocument()
  })

  it('hides the insufficient funds error while a sponsored option is selected', () => {
    jest.spyOn(walletCanPay, 'default').mockReturnValue(false)
    mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: dailyOffer }))

    const { queryByText } = render(<ExecuteForm {...defaultProps} />)

    expect(
      queryByText("Your connected wallet doesn't have enough funds to execute this transaction."),
    ).not.toBeInTheDocument()
  })

  it('renders the selector and relays through the chain route for a daily offer', async () => {
    mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: dailyOffer }))
    const mockExecuteTx = jest.fn()

    const { getByText, getByTestId } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
      />,
    )

    expect(getByTestId('gas-payer-selector')).toHaveAttribute(
      'data-payer',
      JSON.stringify({ kind: 'choice', value: 'SPONSORED', options: ['SPONSORED', 'WALLET'] }),
    )
    fireEvent.click(getByText('Execute'))

    await waitFor(() => {
      expect(mockExecuteTx).toHaveBeenCalledWith(
        expect.anything(),
        safeTransaction,
        defaultProps.txId,
        undefined,
        true,
        false,
        null,
        false,
      )
    })
  })

  it('relays through the Workspace for a subscription offer', async () => {
    mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: subscriptionOffer }))
    const mockExecuteTx = jest.fn()

    const { getByText } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
      />,
    )

    fireEvent.click(getByText('Execute'))

    await waitFor(() => {
      expect(mockExecuteTx).toHaveBeenCalledWith(
        expect.anything(),
        safeTransaction,
        defaultProps.txId,
        undefined,
        true,
        false,
        SPACE_ID,
        false,
      )
    })
  })

  it('relays a Safe-pays tx through the public route, never against the Workspace allowance', async () => {
    // The CGW refuses refunding transactions on the Workspace route (REFUNDING_TRANSACTION).
    mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: subscriptionOffer }))
    const mockExecuteTx = jest.fn()
    const safePaysTx = createMockSafeTransaction({
      to: safeTransaction.data.to,
      data: safeTransaction.data.data,
      value: safeTransaction.data.value,
    })
    Object.assign(safePaysTx.data, {
      safeTxGas: '12983',
      baseGas: '72094',
      gasPrice: '1000000000',
      refundReceiver: '0x53b3BDD8dB8352D9aB7bF39A527F9C24fC404DcD',
    })

    const { getByText } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safePaysTx}
        txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
      />,
    )

    fireEvent.click(getByText('Execute'))

    await waitFor(() => {
      expect(mockExecuteTx).toHaveBeenCalledWith(
        expect.anything(),
        safePaysTx,
        defaultProps.txId,
        undefined,
        true,
        false,
        null,
        true,
      )
    })
  })

  it('locks the wallet and executes through it when the subscription is exhausted', async () => {
    mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: exhaustedSubscriptionOffer }))
    const mockExecuteTx = jest.fn()

    const { getByText, getByTestId } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
      />,
    )

    expect(getByTestId('gas-payer-selector')).toHaveAttribute(
      'data-payer',
      JSON.stringify({ kind: 'locked', value: 'WALLET' }),
    )
    expect(getByText('Execute')).toBeEnabled()
    fireEvent.click(getByText('Execute'))

    await waitFor(() => {
      expect(mockExecuteTx).toHaveBeenCalledWith(
        expect.anything(),
        safeTransaction,
        defaultProps.txId,
        undefined,
        false,
        false,
        null,
        false,
      )
    })
  })

  it('renders no fee card before the payload exists', () => {
    const { queryByTestId } = render(<ExecuteForm {...defaultProps} />)

    expect(queryByTestId('gas-payer-selector')).not.toBeInTheDocument()
  })

  it('shows the gas-too-high banner when the campaign refuses the current gas price', () => {
    mockUseGasPaymentOptions.mockReturnValue(
      gasPaymentOptions({
        offer: { option: 'NO_FEE_CAMPAIGN', disabledReason: 'GAS_TOO_HIGH', remaining: 3, limit: 5 },
      }),
    )

    const { getByTestId } = render(<ExecuteForm {...defaultProps} safeTx={safeTransaction} />)

    expect(getByTestId('gas-too-high-banner')).toBeInTheDocument()
    expect(getByTestId('gas-payer-selector')).toHaveAttribute(
      'data-payer',
      JSON.stringify({ kind: 'locked', value: 'WALLET' }),
    )
  })

  it('locks the wallet and executes through it while nothing is on offer', async () => {
    mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: null, showsProUpsell: false }))
    const mockExecuteTx = jest.fn()

    const { getByText, getByTestId } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
      />,
    )

    expect(getByTestId('gas-payer-selector')).toHaveAttribute(
      'data-payer',
      JSON.stringify({ kind: 'locked', value: 'WALLET' }),
    )
    expect(getByText('Execute')).toBeEnabled()
    fireEvent.click(getByText('Execute'))

    await waitFor(() => {
      expect(mockExecuteTx).toHaveBeenCalledWith(
        expect.anything(),
        safeTransaction,
        defaultProps.txId,
        undefined,
        false,
        false,
        null,
        false,
      )
    })
  })

  it('publishes the gas payer to the tx flow and clears it on unmount', () => {
    const setGasPaymentOption = jest.fn()
    mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: dailyOffer }))

    const { unmount } = render(
      <TxFlowContext.Provider value={{ ...initialContext, setGasPaymentOption }}>
        <ExecuteForm {...defaultProps} safeTx={safeTransaction} />
      </TxFlowContext.Provider>,
    )

    expect(setGasPaymentOption).toHaveBeenLastCalledWith('FREE_DAILY_LIMIT')
    unmount()
    expect(setGasPaymentOption).toHaveBeenLastCalledWith(undefined)
  })

  it('shows an execution validation error', () => {
    jest
      .spyOn(useIsValidExecution, 'default')
      .mockReturnValue({ executionValidationError: new Error('Some error'), isValidExecutionLoading: false })

    const { getByText } = render(
      <ExecuteForm
        {...defaultProps}
        txActions={{
          proposeTx: jest.fn(),
          signTx: jest.fn(),
          executeTx: jest.fn(),
          signProposerTx: jest.fn(),
        }}
      />,
    )

    expect(getByText(/Could not check this transaction/)).toBeInTheDocument()
  })

  it('shows a gasLimit error', () => {
    jest
      .spyOn(useGasLimit, 'default')
      .mockReturnValue({ gasLimitError: new Error('Gas limit error'), gasLimitLoading: false })

    const { getByText } = render(<ExecuteForm {...defaultProps} />)

    expect(getByText(/Could not check this transaction/)).toBeInTheDocument()
  })

  it('execute the tx when the submit button is clicked', async () => {
    const mockExecuteTx = jest.fn().mockResolvedValue({ txId: '0x123', isExecuted: true })

    const { getByText } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{
          proposeTx: jest.fn(),
          signTx: jest.fn(),
          executeTx: mockExecuteTx,
          signProposerTx: jest.fn(),
        }}
      />,
    )

    const button = getByText('Execute')

    fireEvent.click(button)

    await waitFor(() => {
      expect(mockExecuteTx).toHaveBeenCalled()
    })
  })

  describe('success screen scope', () => {
    const renderWithModal = (result = { txId: '0xexecuted', isExecuted: true }) => {
      const setTxFlow = jest.fn()
      const mockExecuteTx = jest.fn().mockResolvedValue(result)
      const view = render(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <ExecuteForm
            {...defaultProps}
            safeTx={safeTransaction}
            txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
          />
        </TxModalContext.Provider>,
      )
      return { ...view, setTxFlow, mockExecuteTx }
    }

    it('hands the selected Safe to the success screen when a Space-level scope is active', async () => {
      mockUseSafeScope.mockReturnValue({
        chainId: '11155111',
        safeAddress: '0x0000000000000000000000000000000000000001',
        scopeKey: '11155111:0x0000000000000000000000000000000000000001',
        safeLoaded: true,
        safeLoading: false,
      })
      const { getByText, setTxFlow, mockExecuteTx } = renderWithModal()

      fireEvent.click(getByText('Execute'))

      await waitFor(() => expect(mockExecuteTx).toHaveBeenCalled())
      await waitFor(() => expect(setTxFlow).toHaveBeenCalled())
      const [element] = setTxFlow.mock.calls[0]
      expect(element.type).toBe(SuccessScreenFlow)
      expect(element.props).toEqual({
        txId: '0xexecuted',
        scope: { chainId: '11155111', safeAddress: '0x0000000000000000000000000000000000000001' },
      })
    })

    it('should hand the hold of Finish that the flow set to the success screen', async () => {
      const renderFinish = jest.fn()
      const setTxFlow = jest.fn()
      const mockExecuteTx = jest.fn().mockResolvedValue({ txId: '0xexecuted', isExecuted: true })
      const { getByText } = render(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <TxFlowContext.Provider value={{ ...initialContext, renderFinish }}>
            <ExecuteForm
              {...defaultProps}
              safeTx={safeTransaction}
              txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
            />
          </TxFlowContext.Provider>
        </TxModalContext.Provider>,
      )

      fireEvent.click(getByText('Execute'))

      await waitFor(() => expect(setTxFlow).toHaveBeenCalled())
      const [element] = setTxFlow.mock.calls[0]
      expect(element.type).toBe(SuccessScreenFlow)
      expect(element.props.renderFinish).toBe(renderFinish)
    })

    it('opens the success screen without a scope on a Safe-level route', async () => {
      mockUseSafeScope.mockReturnValue(undefined)
      const { getByText, setTxFlow, mockExecuteTx } = renderWithModal()

      fireEvent.click(getByText('Execute'))

      await waitFor(() => expect(mockExecuteTx).toHaveBeenCalled())
      await waitFor(() => expect(setTxFlow).toHaveBeenCalled())
      expect(setTxFlow.mock.calls[0][0].props).toEqual({ txId: '0xexecuted', scope: undefined })
    })

    it('hands the selected Safe to the nested success screen when a parent Safe queued the execution', async () => {
      const chainId = faker.string.numeric(5)
      const safeAddress = faker.finance.ethereumAddress()
      const parentTxId = faker.string.hexadecimal({ length: 64 })
      mockUseSafeScope.mockReturnValue({
        chainId,
        safeAddress,
        scopeKey: `${chainId}:${safeAddress}`,
        safeLoaded: true,
        safeLoading: false,
      })
      const { getByText, setTxFlow, mockExecuteTx } = renderWithModal({ txId: parentTxId, isExecuted: false })

      fireEvent.click(getByText('Execute'))

      await waitFor(() => expect(mockExecuteTx).toHaveBeenCalled())
      await waitFor(() => {
        expect(setTxFlow).toHaveBeenCalledWith(
          expect.objectContaining({
            type: NestedTxSuccessScreenFlow,
            props: { txId: parentTxId, scope: { chainId, safeAddress } },
          }),
          undefined,
          false,
        )
      })
    })
  })

  it('shows a disabled submit button if there is no safeTx', () => {
    const { getByText } = render(<ExecuteForm {...defaultProps} safeTx={undefined} />)

    const button = getByText('Execute')

    expect(button).toBeInTheDocument()
    expect(button).toBeDisabled()
  })

  it('shows a disabled submit button if passed via props', () => {
    const { getByText } = render(<ExecuteForm safeTx={safeTransaction} disableSubmit {...defaultProps} />)

    const button = getByText('Execute')

    expect(button).toBeInTheDocument()
    expect(button).toBeDisabled()
  })

  it('shows a disabled submit button if the Safe cannot cover the fee it was signed to pay', () => {
    mockSafeCannotCoverFee.current = true

    const { getByText } = render(<ExecuteForm {...defaultProps} safeTx={safeTransaction} />)

    expect(getByText('Execute')).toBeDisabled()
  })

  it('shows a disabled submit button if the same safe is connected', () => {
    const { getByText } = render(<ExecuteForm {...defaultProps} isExecutionLoop={true} />)

    const button = getByText('Execute')

    expect(button).toBeInTheDocument()
    expect(button).toBeDisabled()
  })

  it('shows a disabled submit button if there is a high or critical risk and user has not confirmed it', () => {
    const { getByText } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txSecurity={{ ...defaultProps.txSecurity, isRiskConfirmed: false, needsRiskConfirmation: true }}
      />,
    )

    const button = getByText('Execute')

    expect(button).toBeInTheDocument()
    expect(button).toBeDisabled()
  })

  it('shows an enabled submit button if there is a high or critical risk and user has confirmed it', () => {
    const { getByText } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txSecurity={{ ...defaultProps.txSecurity, isRiskConfirmed: true, needsRiskConfirmation: true }}
      />,
    )

    const button = getByText('Execute')

    expect(button).toBeInTheDocument()
    expect(button).not.toBeDisabled()
  })

  it('blocks execution and shows the simulation-failed banner on SIMULATION_FAILED', async () => {
    const mockExecuteTx = jest.fn().mockRejectedValue(new RelaySimulationError('SIMULATION_FAILED', 'expected revert'))

    const { getByText } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
      />,
    )

    fireEvent.click(getByText('Execute'))

    await waitFor(() => {
      expect(getByText(/expected to fail on-chain/i)).toBeInTheDocument()
    })
    // The doomed tx can no longer be submitted.
    expect(getByText('Execute')).toBeDisabled()
  })

  describe('gas payment refusals', () => {
    it('excludes the refused option and explains the refusal', async () => {
      mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: subscriptionOffer }))
      const mockExecuteTx = jest
        .fn()
        .mockRejectedValue(
          new QuotaExceededError('sponsored_transactions', 50, 50, '2026-11-01T00:00:00.000Z', 'Quota exceeded'),
        )

      const { getByText } = render(
        <ExecuteForm
          {...defaultProps}
          safeTx={safeTransaction}
          txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
        />,
      )
      fireEvent.click(getByText('Execute'))

      await waitFor(() => {
        expect(
          getByText(
            'Your Workspace has used all 50 sponsored transactions of this cycle until Nov 1, 2026. Pay the gas with your connected wallet instead.',
          ),
        ).toBeInTheDocument()
      })
      expect(mockExclude).toHaveBeenCalledWith(['SUBSCRIPTION'])
      expect(mockExecuteTx).toHaveBeenCalledTimes(1)
      expect(getByText('Execute')).toBeEnabled()
    })

    it('reports any other error as a submit error', async () => {
      const setSubmitError = jest.fn()
      mockUseGasPaymentOptions.mockReturnValue(gasPaymentOptions({ offer: dailyOffer }))
      const error = new Error('Something broke')
      const mockExecuteTx = jest.fn().mockRejectedValue(error)

      const { getByText } = render(
        <TxFlowContext.Provider value={{ ...initialContext, setSubmitError }}>
          <ExecuteForm
            {...defaultProps}
            safeTx={safeTransaction}
            txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
          />
        </TxFlowContext.Provider>,
      )
      fireEvent.click(getByText('Execute'))

      await waitFor(() => expect(setSubmitError).toHaveBeenCalledWith(error))
      expect(mockExclude).not.toHaveBeenCalled()
    })
  })

  it('reports a rejection that the wallet throws as a plain EIP-1193 object as a user rejection', async () => {
    const setSubmitError = jest.fn()
    const setIsRejectedByUser = jest.fn()
    const mockExecuteTx = jest.fn().mockRejectedValue({ code: 4001, message: 'User rejected transaction' })

    const { getByText } = render(
      <TxFlowContext.Provider value={{ ...initialContext, setSubmitError, setIsRejectedByUser }}>
        <ExecuteForm
          {...defaultProps}
          safeTx={safeTransaction}
          txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
        />
      </TxFlowContext.Provider>,
    )
    fireEvent.click(getByText('Execute'))

    await waitFor(() => expect(setIsRejectedByUser).toHaveBeenCalledWith(true))
    expect(setSubmitError).not.toHaveBeenCalledWith(expect.any(Error))
  })

  it('offers an "Execute anyway" retry with acceptUnverifiedSimulation on INDETERMINATE_SIMULATION', async () => {
    const mockExecuteTx = jest
      .fn()
      .mockRejectedValueOnce(new RelaySimulationError('INDETERMINATE_SIMULATION', 'service down'))
      .mockResolvedValueOnce({ txId: '0xnewtx', isExecuted: true })

    const { getByText, getByTestId } = render(
      <ExecuteForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{ ...defaultProps.txActions, executeTx: mockExecuteTx }}
      />,
    )

    fireEvent.click(getByText('Execute'))

    await waitFor(() => {
      expect(getByText(/couldn't review this transaction/i)).toBeInTheDocument()
    })

    // First attempt didn't opt into the unverified relay.
    expect(mockExecuteTx).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      expect.anything(),
      undefined,
      expect.anything(),
      false,
      null,
      expect.anything(),
    )

    fireEvent.click(getByTestId('relay-accept-unverified-btn'))

    await waitFor(() => {
      // Retry forwards acceptUnverifiedSimulation = true.
      expect(mockExecuteTx).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        expect.anything(),
        undefined,
        expect.anything(),
        true,
        null,
        expect.anything(),
      )
    })
  })
})
