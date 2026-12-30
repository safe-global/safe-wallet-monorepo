import type { MockedFunction } from 'vitest'
import { type ReactElement } from 'react'
import * as hooks from '@/components/tx/shared/hooks'
import * as useValidateTxData from '@/hooks/useValidateTxData'
import { SignForm } from '../SignForm'
import { render as renderTestUtils } from '@/tests/test-utils'
import { createMockSafeTransaction } from '@/tests/transactions'
import { OperationType } from '@safe-global/types-kit'
import { fireEvent, waitFor } from '@testing-library/react'
import { initialContext, TxFlowContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { TxModalContext } from '@/components/tx-flow'
import { NestedTxSuccessScreenFlow } from '@/components/tx-flow/flows/NestedTxSuccessScreenFlow'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { faker } from '@faker-js/faker'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import type {
  RecipientAnalysisResults,
  ContractAnalysisResults,
  DeadlockAnalysisResults,
  ThreatAnalysisResults,
} from '@safe-global/utils/features/safe-shield/types'

// We assume that CheckWallet always returns true
vi.mock('@/components/common/CheckWallet', () => ({
  default({ children }: { children: (ok: boolean) => ReactElement }) {
    return children(true)
  },
}))

vi.mock('@safe-global/views/components/tx-flow/safe-scope/context', async () => ({
  ...(await vi.importActual('@safe-global/views/components/tx-flow/safe-scope/context')),
  useSafeScope: vi.fn(),
}))
const mockUseSafeScope = useSafeScope as MockedFunction<typeof useSafeScope>

const setTxFlow = vi.fn()

const render = (ui: ReactElement, txFlowContext: Partial<TxFlowContextType> = {}) => {
  return renderTestUtils(
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: vi.fn() }}>
      <TxFlowContext.Provider value={{ ...initialContext, ...txFlowContext }}>{ui}</TxFlowContext.Provider>
    </TxModalContext.Provider>,
  )
}

describe('SignForm', () => {
  const safeTransaction = createMockSafeTransaction({
    to: '0x1',
    data: '0x',
    operation: OperationType.Call,
  })

  const defaultProps = {
    onSubmit: vi.fn(),
    txId: '0x01231',
    isOwner: true,
    txActions: {
      proposeTx: vi.fn(),
      signTx: vi.fn(),
      executeTx: vi.fn(),
      signProposerTx: vi.fn(),
    },
    txSecurity: {
      setRecipientAddresses: vi.fn(),
      setPoisoningAddresses: vi.fn(),
      setSafeTx: vi.fn(),
      setAnalysisOnlyTx: vi.fn(),
      setDraftTx: vi.fn(),
      isBlockedByPolicyGuard: false,
      recipient: [undefined, undefined, false] as AsyncResult<RecipientAnalysisResults>,
      contract: [undefined, undefined, false] as AsyncResult<ContractAnalysisResults>,
      threat: [undefined, undefined, false] as AsyncResult<ThreatAnalysisResults>,
      deadlock: [undefined, undefined, false] as AsyncResult<DeadlockAnalysisResults>,
      nestedThreat: [undefined, undefined, false] as AsyncResult<ThreatAnalysisResults>,
      isNested: false,
      needsRiskConfirmation: false,
      isRiskConfirmed: false,
      setIsRiskConfirmed: vi.fn(),
      safeAnalysis: null,
      addToTrustedList: vi.fn(),
      hasProFeatures: true,
      isSafePro: true,
      isOffchainMessage: false,
    },
    options: [
      { id: 'sign', label: 'Sign' },
      { id: 'execute', label: 'Execute' },
    ],
    onChange: vi.fn(),
    slotId: 'sign',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(useValidateTxData, 'useValidateTxData').mockReturnValue([undefined, undefined, false])
    mockUseSafeScope.mockReturnValue(undefined)
  })

  it('displays a warning if connected wallet already signed the tx', () => {
    vi.spyOn(hooks, 'useAlreadySigned').mockReturnValue(true)

    const { getByText } = render(<SignForm {...defaultProps} />)

    expect(getByText('You have already signed this transaction.')).toBeInTheDocument()
  })

  it('does not display a warning if connected wallet has not signed the tx yet', () => {
    vi.spyOn(hooks, 'useAlreadySigned').mockReturnValue(false)

    const { queryByText } = render(<SignForm {...defaultProps} />)

    expect(queryByText('You have already signed this transaction.')).not.toBeInTheDocument()
  })

  it('shows a non-owner error', () => {
    vi.spyOn(hooks, 'useAlreadySigned').mockReturnValue(false)

    const { queryByText } = render(<SignForm {...defaultProps} isOwner={false} />)

    expect(
      queryByText(
        'You are currently not a signer of this Safe account and won&apos;t be able to submit this transaction.',
      ),
    ).not.toBeInTheDocument()
  })

  it('signs a transaction', async () => {
    const mockSignTx = vi.fn().mockResolvedValue({ txId: '0x123', isNestedSigning: false })

    const { getByText } = render(
      <SignForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{
          proposeTx: vi.fn(),
          signTx: mockSignTx,
          executeTx: vi.fn(),
          signProposerTx: vi.fn(),
        }}
      />,
    )

    const button = getByText('Sign')

    fireEvent.click(button)

    await waitFor(() => {
      expect(mockSignTx).toHaveBeenCalled()
    })
  })

  it('reports a rejection that the wallet throws as a plain EIP-1193 object as a user rejection', async () => {
    const setSubmitError = vi.fn()
    const setIsRejectedByUser = vi.fn()

    const { getByText } = render(
      <SignForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{
          ...defaultProps.txActions,
          signTx: vi.fn().mockRejectedValue({ code: 4001, message: 'User rejected transaction' }),
        }}
      />,
      { setSubmitError, setIsRejectedByUser },
    )

    fireEvent.click(getByText('Sign'))

    await waitFor(() => expect(setIsRejectedByUser).toHaveBeenCalledWith(true))
    expect(setSubmitError).not.toHaveBeenCalledWith(expect.any(Error))
  })

  it('reports any other plain RPC error as a submit error', async () => {
    const setSubmitError = vi.fn()
    const setIsRejectedByUser = vi.fn()

    const { getByText } = render(
      <SignForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{
          ...defaultProps.txActions,
          signTx: vi.fn().mockRejectedValue({ code: -32000, message: 'execution reverted' }),
        }}
      />,
      { setSubmitError, setIsRejectedByUser },
    )

    fireEvent.click(getByText('Sign'))

    await waitFor(() => expect(setSubmitError).toHaveBeenCalledWith(expect.any(Error)))
    expect(setIsRejectedByUser).not.toHaveBeenCalledWith(true)
  })

  it('closes the flow after signing when no execution follows', async () => {
    const signedTxId = 'multisig_0x1_0x2'
    const continueToExecute = vi.fn()

    const { getByText } = render(
      <SignForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{
          ...defaultProps.txActions,
          signTx: vi.fn().mockResolvedValue({ txId: signedTxId, isNestedSigning: false }),
        }}
      />,
      { willSignBeforeExecute: false, continueToExecute },
    )

    fireEvent.click(getByText('Sign'))

    await waitFor(() => {
      expect(setTxFlow).toHaveBeenCalledWith(undefined)
    })
    expect(continueToExecute).not.toHaveBeenCalled()
  })

  it('continues to the execute step instead of closing when the Safe requires signing before executing', async () => {
    const signedTxId = 'multisig_0x1_0x2'
    const continueToExecute = vi.fn()

    const { getByText } = render(
      <SignForm
        {...defaultProps}
        safeTx={safeTransaction}
        txActions={{
          ...defaultProps.txActions,
          signTx: vi.fn().mockResolvedValue({ txId: signedTxId, isNestedSigning: false }),
        }}
      />,
      { willSignBeforeExecute: true, continueToExecute },
    )

    fireEvent.click(getByText('Sign'))

    await waitFor(() => {
      expect(continueToExecute).toHaveBeenCalledWith(signedTxId)
    })
    expect(setTxFlow).not.toHaveBeenCalled()
  })

  describe('nested signing success screen', () => {
    const signedTxId = 'multisig_0x1_0x2'

    const renderNestedSigning = () =>
      render(
        <SignForm
          {...defaultProps}
          safeTx={safeTransaction}
          txActions={{
            ...defaultProps.txActions,
            signTx: vi.fn().mockResolvedValue({ txId: signedTxId, isNestedSigning: true }),
          }}
        />,
        { willSignBeforeExecute: false },
      )

    it('hands the selected Safe to the nested success screen when a Space-level scope is active', async () => {
      const chainId = faker.string.numeric(5)
      const safeAddress = faker.finance.ethereumAddress()
      mockUseSafeScope.mockReturnValue({
        chainId,
        safeAddress,
        scopeKey: `${chainId}:${safeAddress}`,
        safeLoaded: true,
        safeLoading: false,
      })
      const { getByText } = renderNestedSigning()

      fireEvent.click(getByText('Sign'))

      await waitFor(() => {
        expect(setTxFlow).toHaveBeenCalledWith(
          expect.objectContaining({
            type: NestedTxSuccessScreenFlow,
            props: { txId: signedTxId, scope: { chainId, safeAddress } },
          }),
          undefined,
          false,
        )
      })
    })

    it('opens the nested success screen without a scope on a Safe-level route', async () => {
      const { getByText } = renderNestedSigning()

      fireEvent.click(getByText('Sign'))

      await waitFor(() => {
        expect(setTxFlow).toHaveBeenCalledWith(
          expect.objectContaining({
            type: NestedTxSuccessScreenFlow,
            props: { txId: signedTxId, scope: undefined },
          }),
          undefined,
          false,
        )
      })
    })
  })

  describe('shows a disabled submit button if', () => {
    it('there is no safeTx', () => {
      const { getByText } = render(<SignForm {...defaultProps} safeTx={undefined} />)

      const button = getByText('Sign')

      expect(button).toBeInTheDocument()
      expect(button).toBeDisabled()
    })

    it('is submit loading', () => {
      const { getByTestId } = render(<SignForm {...defaultProps} />, { isSubmitLoading: true })

      const button = getByTestId('combo-submit-sign')

      expect(button).toBeInTheDocument()
      expect(button).toBeDisabled()
    })

    it('passed via props', () => {
      const { getByText } = render(<SignForm {...defaultProps} safeTx={safeTransaction} disableSubmit />)

      const button = getByText('Sign')

      expect(button).toBeInTheDocument()
      expect(button).toBeDisabled()
    })

    it('connected wallet is not an owner', () => {
      const { getByText } = render(<SignForm {...defaultProps} safeTx={safeTransaction} isOwner={false} />)

      const button = getByText('Sign')

      expect(button).toBeInTheDocument()
      expect(button).toBeDisabled()
    })

    it('there is a high or critical risk and user has not confirmed it', () => {
      const { getByText } = render(
        <SignForm
          {...defaultProps}
          safeTx={safeTransaction}
          txSecurity={{ ...defaultProps.txSecurity, needsRiskConfirmation: true, isRiskConfirmed: false }}
        />,
      )

      const button = getByText('Sign')

      expect(button).toBeInTheDocument()
      expect(button).toBeDisabled()
    })
  })

  it('shows an enabled submit button if there is a high or critical risk and user has confirmed it', () => {
    const { getByText } = render(
      <SignForm
        {...defaultProps}
        safeTx={safeTransaction}
        txSecurity={{ ...defaultProps.txSecurity, needsRiskConfirmation: true, isRiskConfirmed: true }}
      />,
    )

    const button = getByText('Sign')

    expect(button).toBeInTheDocument()
    expect(button).not.toBeDisabled()
  })
})
