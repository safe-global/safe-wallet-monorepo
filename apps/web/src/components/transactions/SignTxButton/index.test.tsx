import { DetailedExecutionInfoType } from '@safe-global/store/gateway/types'
import { act, fireEvent, render, screen } from '@/tests/test-utils'
import SignTxButton from '.'
import { executionInfoBuilder, safeTxSummaryBuilder } from '@/tests/builders/safeTx'
import { faker } from '@faker-js/faker'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { mockRole } from '@/tests/mocks/roles'
import { mockSetTxFlow, safeScopeContextFor, TxModalWithScope, unwrapScopedFlow } from '@/tests/mocks/safeScope'
import { ConfirmTxFlow } from '@/components/tx-flow/flows/ConfirmTxFlow'

jest.mock('@/hooks/wallets/useWallet')
jest.mock('@/hooks/useIsSafeOwner')
jest.mock('@/hooks/useIsWrongChain')
jest.mock('@/hooks/useProposers')
jest.mock('@/hooks/useIsNestedSafeOwner')
jest.mock('@/hooks/coreSDK/safeCoreSDK')
jest.mock('@/hooks/useSafeInfo')

jest.mock('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary', () => ({
  ...jest.requireActual('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary'),
  __esModule: true,
  default: jest.fn(),
}))

const txAwaitingSignatureFrom = (signerAddress: string) =>
  safeTxSummaryBuilder()
    .with({
      executionInfo: executionInfoBuilder()
        .with({
          type: DetailedExecutionInfoType.MULTISIG,
          confirmationsRequired: 3,
          confirmationsSubmitted: 1,
          missingSigners: [{ value: signerAddress }, { value: faker.finance.ethereumAddress() }],
        })
        .build(),
    })
    .build()

describe('SignTxButton', () => {
  const txAwaitingAnotherSigner = txAwaitingSignatureFrom(faker.finance.ethereumAddress())

  const getConfirmButton = () => screen.getByRole('button', { name: 'Confirm' })

  beforeEach(() => {
    jest.clearAllMocks()
    mockSafeInfo({ deployed: true })
  })

  it('should be disabled without any wallet connected', () => {
    mockRole('disconnected')

    render(<SignTxButton txSummary={txAwaitingAnotherSigner} />)

    expect(getConfirmButton()).toBeDisabled()
  })

  it('should be disabled with non-owner connected', () => {
    mockRole('nonOwner')

    render(<SignTxButton txSummary={txAwaitingAnotherSigner} />)

    expect(getConfirmButton()).toBeDisabled()
  })

  it('uses the label it is given', () => {
    mockRole('disconnected')

    render(<SignTxButton txSummary={txAwaitingAnotherSigner} label="Sign" />)

    expect(screen.getByRole('button', { name: 'Sign' })).toBeInTheDocument()
  })

  it('should be enabled with missing signer connected', () => {
    const wallet = mockRole('owner')

    render(<SignTxButton txSummary={txAwaitingSignatureFrom(wallet?.address ?? '')} />)

    expect(getConfirmButton()).toBeEnabled()
  })

  it('keeps its usual size and label unless the dense Space queue row is asked for', () => {
    const wallet = mockRole('owner')
    const tx = txAwaitingSignatureFrom(wallet?.address ?? '')

    const { rerender } = render(<SignTxButton txSummary={tx} compact />)

    expect(getConfirmButton()).not.toHaveClass('h-6')

    rerender(<SignTxButton txSummary={tx} compact dense />)

    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign' })).toHaveClass('h-6', 'w-20')
  })

  it('shows its hint on focus while the wallet can sign', async () => {
    const wallet = mockRole('owner')

    render(
      <SignTxButton
        txSummary={txAwaitingSignatureFrom(wallet?.address ?? '')}
        compact
        dense
        hint="Yours is the last signature. You can execute right after."
      />,
    )
    act(() => screen.getByRole('button', { name: 'Sign' }).focus())

    expect(await screen.findByText('Yours is the last signature. You can execute right after.')).toBeInTheDocument()
  })

  it('keeps its hint hidden while the wallet cannot sign', async () => {
    mockRole('nonOwner')

    render(<SignTxButton txSummary={txAwaitingAnotherSigner} compact dense hint="Hint" />)
    act(() => screen.getByRole('button', { name: 'Sign' }).focus())

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByText('Hint')).not.toBeInTheDocument()
  })

  it('should be disabled for a proposer who is not a missing signer', () => {
    mockRole('proposer')

    render(<SignTxButton txSummary={txAwaitingAnotherSigner} />)

    expect(getConfirmButton()).toBeDisabled()
  })

  describe('opening the confirm flow', () => {
    const clickConfirm = (scope?: ReturnType<typeof safeScopeContextFor>) => {
      const wallet = mockRole('owner')
      const setTxFlow = mockSetTxFlow()
      render(
        <TxModalWithScope setTxFlow={setTxFlow} scope={scope}>
          <SignTxButton txSummary={txAwaitingSignatureFrom(wallet?.address ?? '')} />
        </TxModalWithScope>,
      )
      fireEvent.click(getConfirmButton())
      expect(setTxFlow).toHaveBeenCalledTimes(1)
      return setTxFlow.mock.calls[0]
    }

    it('opens it unwrapped on a Safe-level page', () => {
      const [txFlow, onClose, shouldWarn] = clickConfirm()

      expect(txFlow?.type).toBe(ConfirmTxFlow)
      expect(onClose).toBeUndefined()
      expect(shouldWarn).toBe(false)
    })

    it("opens it inside the row's SafeScope", () => {
      const target = { chainId: faker.string.numeric(5), safeAddress: faker.finance.ethereumAddress() }

      const [txFlow, , shouldWarn] = clickConfirm(safeScopeContextFor(target))

      const { flow, target: flowTarget } = unwrapScopedFlow(txFlow)
      expect(flow?.type).toBe(ConfirmTxFlow)
      expect(flowTarget).toEqual(target)
      expect(shouldWarn).toBe(false)
    })
  })
})
