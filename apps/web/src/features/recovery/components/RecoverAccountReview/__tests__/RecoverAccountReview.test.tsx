import type { Mock, MockedFunction } from 'vitest'
import type { ReactElement } from 'react'
import { faker } from '@faker-js/faker'
import type { SafeTransaction } from '@safe-global/types-kit'
import { act, fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { mockCurrentChain, mockSafeInfo, mockWallet } from '@/tests/mocks/hooks'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { dispatchRecoveryProposal } from '../../../public/services/recovery-sender'
import RecoverAccountReview from '../index'

type GasPrice = { maxFeePerGas: bigint; maxPriorityFeePerGas: bigint }
const mockUseGasPrice = vi.fn<(...args: []) => [GasPrice | undefined, Error | undefined, boolean]>()
vi.mock('@/hooks/useGasPrice', () => ({ default: () => mockUseGasPrice() }))

const DELAY_MODIFIER = faker.finance.ethereumAddress()
vi.mock('../../../public/hooks/useRecovery', () => ({ default: () => [[]] }))
vi.mock('../../../public/store/selectors', () => ({
  selectDelayModifierByRecoverer: () => ({ address: DELAY_MODIFIER, delay: BigInt(0) }),
}))
vi.mock('../../../hooks/useIsValidRecoveryExecution', () => ({
  useIsValidRecoveryExecTransactionFromModule: () => [undefined, undefined],
}))
vi.mock('../../../public/services/recovery-sender', () => ({ dispatchRecoveryProposal: vi.fn() }))
vi.mock('../../../public/services/transaction', () => ({
  getRecoveryProposalTransactions: () => [{ to: faker.finance.ethereumAddress(), value: '0', data: '0x' }],
}))

vi.mock('@/components/tx/confirmation-views/useTxPreview', () => ({ default: () => [undefined] }))
vi.mock('@/components/tx/security/BalanceChanges', () => ({ BalanceChanges: () => null }))
vi.mock('@/components/new-safe/create/NetworkWarning', () => ({ default: () => null }))
vi.mock('@/components/common/CheckWallet', () => ({
  default({ children }: { children: (ok: boolean) => ReactElement }) {
    return children(true)
  },
}))

vi.mock('@/hooks/wallets/useWallet')
vi.mock('@/hooks/wallets/useOnboard', () => ({ default: () => ({}) }))
vi.mock('@/hooks/useSafeInfo')
vi.mock('@/hooks/useChains')

const mockDispatchRecoveryProposal = dispatchRecoveryProposal as MockedFunction<typeof dispatchRecoveryProposal>
const GAS_PRICE: GasPrice = { maxFeePerGas: BigInt(2), maxPriorityFeePerGas: BigInt(1) }

const buildContext = (safeTx?: SafeTransaction) => safeTxContextBuilder().with({ safeTx }).build()

const renderReview = (context = buildContext(safeTxBuilder().build())) => {
  render(
    <SafeTxContext.Provider value={context}>
      <RecoverAccountReview threshold="1" owners={[{ value: faker.finance.ethereumAddress() }]} />
    </SafeTxContext.Provider>,
  )
  return screen.getByTestId('execute-btn')
}

describe('RecoverAccountReview', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mockSafeInfo()
    const chain = mockCurrentChain()
    ;((await import('@/hooks/useChains')).default as Mock).mockReturnValue({ configs: [chain] })
    mockWallet()
  })

  afterEach(() => act(() => setSafeSDK(undefined)))

  it('keeps Execute disabled while the gas price has not loaded', () => {
    mockUseGasPrice.mockReturnValue([undefined, undefined, true])

    const executeButton = renderReview()
    fireEvent.click(executeButton)

    expect(executeButton).toBeDisabled()
    expect(mockDispatchRecoveryProposal).not.toHaveBeenCalled()
  })

  it('explains why Execute stays disabled when the gas price cannot be loaded', () => {
    mockUseGasPrice.mockReturnValue([undefined, new Error('Gas oracle unavailable'), false])

    const executeButton = renderReview()

    expect(screen.getByText("Couldn't load the gas price")).toBeInTheDocument()
    expect(executeButton).toBeDisabled()
  })

  it('sends the recovery proposal to the Delay modifier once the gas price has loaded', async () => {
    mockUseGasPrice.mockReturnValue([GAS_PRICE, undefined, false])

    const executeButton = renderReview()
    expect(executeButton).toBeEnabled()
    fireEvent.click(executeButton)

    await waitFor(() => expect(mockDispatchRecoveryProposal).toHaveBeenCalledTimes(1))
    expect(mockDispatchRecoveryProposal.mock.calls[0][0]).toMatchObject({ delayModifierAddress: DELAY_MODIFIER })
  })

  it('builds the recovery proposal once the Safe SDK is ready when the review opens before it', async () => {
    mockUseGasPrice.mockReturnValue([GAS_PRICE, undefined, false])
    const proposal = safeTxBuilder().build()
    const context = buildContext()

    renderReview(context)
    expect(context.setSafeTxError).not.toHaveBeenCalled()
    act(() => setSafeSDK(safeSDKCreating(proposal)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(proposal))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
