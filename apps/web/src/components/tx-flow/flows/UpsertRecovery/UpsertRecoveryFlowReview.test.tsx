import type { ReactNode } from 'react'
import type { JsonRpcProvider } from 'ethers'
import { act, advanceClock, render, waitFor } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { UpsertRecoveryFlowReview } from './UpsertRecoveryFlowReview'
import { UpsertRecoveryFlowFields, type UpsertRecoveryFlowProps } from '.'
import { DAY_IN_SECONDS } from './useRecoveryPeriods'
import { TxFlowContext, initialContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'

jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({ safe: { chainId: '1' }, safeAddress: '0x0000000000000000000000000000000000000001' }),
}))

jest.mock('@/components/common/EthHashInfo', () => ({
  __esModule: true,
  default: ({ address }: { address: string }) => <span>{address}</span>,
}))

const mockUseWeb3ReadOnly = jest.fn<JsonRpcProvider | undefined, []>()
jest.mock('@/hooks/wallets/web3ReadOnly', () => ({
  __esModule: true,
  useWeb3ReadOnly: () => mockUseWeb3ReadOnly(),
}))

jest.mock('@/features/recovery/public/services/setup', () => ({
  getRecoveryUpsertTransactions: () =>
    Promise.resolve([{ to: faker.finance.ethereumAddress(), value: '0', data: '0x' }]),
}))

jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const renderReview = (data: Partial<UpsertRecoveryFlowProps>, safeTxContext = safeTxContextBuilder().build()) => {
  const context: TxFlowContextType<UpsertRecoveryFlowProps> = {
    ...initialContext,
    data: {
      [UpsertRecoveryFlowFields.recoverer]: faker.finance.ethereumAddress(),
      [UpsertRecoveryFlowFields.delay]: `${DAY_IN_SECONDS * 28}`,
      [UpsertRecoveryFlowFields.customDelay]: '',
      [UpsertRecoveryFlowFields.selectedDelay]: `${DAY_IN_SECONDS * 28}`,
      [UpsertRecoveryFlowFields.expiry]: '0',
      ...data,
    },
  }

  return render(
    <SafeTxContext.Provider value={safeTxContext}>
      <TxFlowContext.Provider value={context as TxFlowContextType}>
        <UpsertRecoveryFlowReview onSubmit={jest.fn()} />
      </TxFlowContext.Provider>
    </SafeTxContext.Provider>,
  )
}

describe('UpsertRecoveryFlowReview', () => {
  beforeEach(() => mockUseWeb3ReadOnly.mockReturnValue(undefined))

  afterEach(() => act(() => setSafeSDK(undefined)))

  it('shows the trusted recoverer of a new setup and says it enables recovery', () => {
    const recoverer = faker.finance.ethereumAddress()

    const { getByText } = renderReview({ recoverer })

    expect(getByText('This transaction will enable the Account recovery feature once executed.')).toBeInTheDocument()
    expect(getByText('Trusted Recoverer')).toBeInTheDocument()
    expect(getByText(recoverer)).toBeInTheDocument()
  })

  it('says it updates recovery when the Safe already has a Delay module', () => {
    const { getByText } = renderReview({ moduleAddress: faker.finance.ethereumAddress() })

    expect(getByText('This transaction will update the Account recovery feature once executed.')).toBeInTheDocument()
  })

  it('renders a non-standard delay and expiry read back from an existing Delay module', () => {
    const delay = `${DAY_IN_SECONDS * 3 + 60 * 60 * 5}`
    const expiry = `${DAY_IN_SECONDS * 10}`

    const { getByText } = renderReview({
      delay,
      selectedDelay: delay,
      expiry,
      moduleAddress: faker.finance.ethereumAddress(),
    })

    expect(getByText('3 days, 5 hours')).toBeInTheDocument()
    expect(getByText('Proposal expiry')).toBeInTheDocument()
    expect(getByText('10 days')).toBeInTheDocument()
  })

  it('renders the label of a dropdown delay and expiry', () => {
    const { getByText } = renderReview({ expiry: `${DAY_IN_SECONDS * 7}` })

    expect(getByText('28 days')).toBeInTheDocument()
    expect(getByText('7 days')).toBeInTheDocument()
  })

  it('renders a custom delay entered in days', () => {
    const { getByText } = renderReview({ delay: `${DAY_IN_SECONDS}`, selectedDelay: '0', customDelay: '1' })

    expect(getByText('1 day')).toBeInTheDocument()
  })

  it('hides the expiry row when the expiry is never', () => {
    const { queryByText } = renderReview({ expiry: '0' })

    expect(queryByText('Proposal expiry')).not.toBeInTheDocument()
  })

  it('builds the recovery setup once the Safe SDK is ready when the review opens before it', async () => {
    mockUseWeb3ReadOnly.mockReturnValue({} as JsonRpcProvider)
    const setupTx = safeTxBuilder().build()
    const safeTxContext = safeTxContextBuilder().build()

    renderReview({}, safeTxContext)
    await advanceClock(1000)
    act(() => setSafeSDK(safeSDKCreating(setupTx)))

    await waitFor(() => expect(safeTxContext.setSafeTx).toHaveBeenCalledWith(setupTx))
    expect(safeTxContext.setSafeTxError).not.toHaveBeenCalled()
  })
})
