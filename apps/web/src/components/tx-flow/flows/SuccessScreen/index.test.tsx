import SuccessScreen from '@/components/tx-flow/flows/SuccessScreen'
import * as useChainIdHook from '@/hooks/useChainId'
import * as usePredictSafeAddressHook from '@/hooks/usePredictSafeAddressFromTxDetails'
import * as useChainsHook from '@/hooks/useChains'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import { txDispatch, TxEvent } from '@/services/tx/txEvents'
import { PendingStatus, PendingTxType, type PendingTxsState } from '@/store/pendingTxsSlice'
import { chainBuilder } from '@/tests/builders/chains'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { act, render, screen } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'

jest.mock('@/hooks/useTxDetails', () => ({
  __esModule: true,
  default: () => [undefined, undefined, false],
}))

jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({
    initial,
    children,
  }: {
    initial?: { chainId: string; safeAddress: string }
    children: React.ReactNode
  }) => (
    <div data-testid="success-scope" data-chain={initial?.chainId} data-safe={initial?.safeAddress}>
      {children}
    </div>
  ),
}))

const TEST_CHAIN_ID = '11155111'
const TEST_SAFE_ADDRESS = '0x0000000000000000000000000000000000000001'
const TX_ID = 'multisig_0xabc'

const processingTxs: PendingTxsState = {
  [TX_ID]: {
    chainId: TEST_CHAIN_ID,
    safeAddress: TEST_SAFE_ADDRESS,
    nonce: 1,
    status: PendingStatus.PROCESSING,
    txHash: '0xdeadbeef',
    submittedAt: Date.now(),
    signerNonce: 7,
    signerAddress: faker.finance.ethereumAddress(),
    txType: PendingTxType.SAFE_TX,
  },
}

const dispatchReverted = (txId: string | undefined) =>
  act(() => {
    txDispatch(TxEvent.REVERTED, {
      nonce: 1,
      txId,
      groupKey: 'group',
      chainId: TEST_CHAIN_ID,
      safeAddress: TEST_SAFE_ADDRESS,
      error: new Error('Transaction reverted by EVM.'),
    })
  })

const dispatchFailed = (txId: string) =>
  act(() => {
    txDispatch(TxEvent.FAILED, {
      nonce: 1,
      txId,
      chainId: TEST_CHAIN_ID,
      safeAddress: TEST_SAFE_ADDRESS,
      error: new Error('Transaction not found. It might have been replaced or cancelled in the connected wallet.'),
    })
  })

const dispatchProcessed = (txId: string) =>
  act(() => {
    txDispatch(TxEvent.PROCESSED, {
      nonce: 1,
      txId,
      chainId: TEST_CHAIN_ID,
      safeAddress: TEST_SAFE_ADDRESS,
      txHash: '0xdeadbeef',
    })
  })

const dispatchSuccess = (txId: string) =>
  act(() => {
    txDispatch(TxEvent.SUCCESS, {
      nonce: 1,
      txId,
      chainId: TEST_CHAIN_ID,
      safeAddress: TEST_SAFE_ADDRESS,
      txHash: '0xdeadbeef',
    })
  })

describe('SuccessScreen', () => {
  const originalAnimationApi: Record<string, PropertyDescriptor | undefined> = {
    getAnimations: Object.getOwnPropertyDescriptor(Element.prototype, 'getAnimations'),
    animate: Object.getOwnPropertyDescriptor(Element.prototype, 'animate'),
  }

  beforeAll(() => {
    // jsdom does not implement the Web Animations API used by the status spinner
    Object.defineProperty(Element.prototype, 'getAnimations', { value: () => [], writable: true })
    Object.defineProperty(Element.prototype, 'animate', { value: () => undefined, writable: true })
  })

  afterAll(() => {
    for (const [name, descriptor] of Object.entries(originalAnimationApi)) {
      if (descriptor) {
        Object.defineProperty(Element.prototype, name, descriptor)
      } else {
        delete (Element.prototype as unknown as Record<string, unknown>)[name]
      }
    }
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    jest.spyOn(useChainIdHook, 'default').mockReturnValue(TEST_CHAIN_ID)
    jest
      .spyOn(useChainsHook, 'useCurrentChain')
      .mockReturnValue(chainBuilder().with({ chainId: TEST_CHAIN_ID }).build())
    jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
      safe: { ...extendedSafeInfoBuilder().build(), chainId: TEST_CHAIN_ID },
      safeAddress: TEST_SAFE_ADDRESS,
      safeError: undefined,
      safeLoaded: true,
      safeLoading: false,
    })
  })

  it('shows the processing status while the transaction is pending', () => {
    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: processingTxs } })

    expect(screen.getByTestId('transaction-status')).toHaveTextContent('Transaction is now processing')
  })

  it('should offer Finish at once, when the flow does not hold it', () => {
    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: processingTxs } })

    expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled()
  })

  it('should hold Finish while the flow says its change is not served yet, and release it once it is', () => {
    let isHeld = true
    const renderFinish = (finish: (isHeld: boolean) => React.ReactElement) => finish(isHeld)
    const view = render(<SuccessScreen txId={TX_ID} renderFinish={renderFinish} />, {
      initialReduxState: { pendingTxs: processingTxs },
    })
    expect(screen.getByRole('button', { name: 'Finish' })).toBeDisabled()

    isHeld = false
    view.rerender(<SuccessScreen txId={TX_ID} renderFinish={renderFinish} />)

    expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled()
  })

  it('should offer Finish despite the hold, when the transaction failed', () => {
    render(<SuccessScreen txId={TX_ID} renderFinish={(finish) => finish(true)} />, {
      initialReduxState: { pendingTxs: processingTxs },
    })

    dispatchReverted(TX_ID)

    expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled()
  })

  it('leaves the processing status for the error status when the transaction reverts', () => {
    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: processingTxs } })

    dispatchReverted(TX_ID)

    // The tx is mined, so it must not keep offering "Speed up" via the processing status
    expect(screen.getByTestId('transaction-status')).toHaveTextContent('Transaction failed')
    expect(screen.getByText('Transaction reverted by EVM.')).toBeInTheDocument()
  })

  it('shows the error even if the pending tx was already cleared from the store', () => {
    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: {} } })

    dispatchReverted(TX_ID)

    expect(screen.getByTestId('transaction-status')).toHaveTextContent('Transaction failed')
    expect(screen.getByText('Transaction reverted by EVM.')).toBeInTheDocument()
  })

  it.each([
    ['a receipt without a revert', dispatchProcessed],
    ['the tx being indexed', dispatchSuccess],
  ])('ignores a late failure for a tx already settled by %s', (_label, dispatchSettled) => {
    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: processingTxs } })

    dispatchSettled(TX_ID)
    // A stale watcher on a replaced hash, or the relay timeout, can report a failure minutes later
    dispatchFailed(TX_ID)
    dispatchReverted(TX_ID)

    expect(screen.queryByText('Transaction reverted by EVM.')).not.toBeInTheDocument()
    expect(screen.getByTestId('transaction-status')).not.toHaveTextContent('Transaction failed')
  })

  it('clears a failure that a later success supersedes', () => {
    const predictedSafeAddress = faker.finance.ethereumAddress()
    jest
      .spyOn(usePredictSafeAddressHook, 'usePredictSafeAddressFromTxDetails')
      .mockReturnValue([predictedSafeAddress, undefined, false])

    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: {} } })

    // A sped-up tx makes the watcher on the replaced hash report a failure the replacement disproves
    dispatchFailed(TX_ID)

    expect(screen.getByTestId('transaction-status')).toHaveTextContent('Transaction failed')
    expect(screen.getByTestId('open-nested-safe-btn')).toHaveAttribute('aria-disabled', 'true')

    dispatchSuccess(TX_ID)

    expect(screen.getByTestId('transaction-status')).not.toHaveTextContent('Transaction failed')
    expect(screen.getByTestId('open-nested-safe-btn')).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('does not offer the nested Safe when the deployment transaction failed', () => {
    const predictedSafeAddress = faker.finance.ethereumAddress()
    jest
      .spyOn(usePredictSafeAddressHook, 'usePredictSafeAddressFromTxDetails')
      .mockReturnValue([predictedSafeAddress, undefined, false])

    // The pending tx is cleared once the tx is mined, so the status alone reads as a success here
    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: {} } })

    // Rendered as a link, so the disabled state is conveyed via `aria-disabled`
    expect(screen.getByTestId('open-nested-safe-btn')).not.toHaveAttribute('aria-disabled', 'true')

    dispatchReverted(TX_ID)

    expect(screen.getByTestId('open-nested-safe-btn')).toHaveAttribute('aria-disabled', 'true')
  })

  it('ignores events belonging to another transaction', () => {
    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: {} } })

    dispatchReverted('multisig_0xother')

    expect(screen.getByTestId('transaction-status')).toHaveTextContent('Transaction was successful')
  })

  it('ignores events without a txId when rendered for a module transaction', () => {
    render(<SuccessScreen txHash="0xdeadbeef" />, { initialReduxState: { pendingTxs: {} } })

    dispatchReverted(undefined)

    // A module tx renders the indexing status; a `groupKey`-only failure must not hijack it
    expect(screen.getByTestId('transaction-status')).toHaveTextContent('Transaction was processed')
  })

  it("re-mounts the selected Safe's scope when a Space-level flow opened it", () => {
    render(<SuccessScreen txId={TX_ID} scope={{ chainId: TEST_CHAIN_ID, safeAddress: TEST_SAFE_ADDRESS }} />, {
      initialReduxState: { pendingTxs: processingTxs },
    })

    const scope = screen.getByTestId('success-scope')
    expect(scope).toHaveAttribute('data-chain', TEST_CHAIN_ID)
    expect(scope).toHaveAttribute('data-safe', TEST_SAFE_ADDRESS)
    expect(scope.querySelector('[data-testid="transaction-status"]')).toBeInTheDocument()
  })

  it('mounts no scope for a Safe-level flow', () => {
    render(<SuccessScreen txId={TX_ID} />, { initialReduxState: { pendingTxs: processingTxs } })

    expect(screen.queryByTestId('success-scope')).not.toBeInTheDocument()
    expect(screen.getByTestId('transaction-status')).toBeInTheDocument()
  })
})
