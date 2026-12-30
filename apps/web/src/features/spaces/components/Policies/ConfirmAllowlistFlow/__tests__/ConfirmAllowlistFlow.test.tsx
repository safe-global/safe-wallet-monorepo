import { faker } from '@faker-js/faker'
import { OperationType } from '@safe-global/types-kit'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import ConfirmTxFlow from '@/components/tx-flow/flows/ConfirmTx'
import type { ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import { multisigTransactionBuilder } from '@/tests/builders/queuedTransaction'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { CancelAllowlistRequest } from '../../utils/cancelAllowlistRequest'
import ReviewQueuedAllowlist from '../ReviewQueuedAllowlist'
import ConfirmAllowlistFlow from '..'

jest.mock('@/components/tx-flow/flows/ConfirmTx', () => ({ __esModule: true, default: jest.fn(() => null) }))
jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children, initial }: { children: React.ReactNode; initial?: { safeAddress: string } }) => (
    <div data-testid="safe-scope" data-safe={initial?.safeAddress}>
      {children}
    </div>
  ),
}))
jest.mock('../ReviewQueuedAllowlist', () => ({ __esModule: true, default: jest.fn(() => null) }))

const mockConfirmTxFlow = jest.mocked(ConfirmTxFlow)
const mockReview = jest.mocked(ReviewQueuedAllowlist)

const configurations = (): PolicyConfiguration[] => [
  {
    target: fakerChecksummedAddress(),
    selector: '0xa9059cbb',
    operation: OperationType.Call,
    policy: fakerChecksummedAddress(),
    data: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  },
]

const flowProps = () => ({
  chainId: '11155111',
  safeAddress: fakerChecksummedAddress(),
  txSummary: multisigTransactionBuilder().build(),
})

const renderReviewStep = () => {
  const { ReviewTransactionComponent } = mockConfirmTxFlow.mock.calls[0][0]
  if (!ReviewTransactionComponent) {
    throw new Error('The flow passed no review step')
  }

  render(<ReviewTransactionComponent {...({ onSubmit: jest.fn() } as ReviewTransactionProps)} />)
}

describe('ConfirmAllowlistFlow', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should review the queued transaction in the scope of its Safe', () => {
    const props = flowProps()

    render(<ConfirmAllowlistFlow {...props} />)

    expect(screen.getByTestId('safe-scope')).toHaveAttribute('data-safe', props.safeAddress)
    expect(mockConfirmTxFlow.mock.calls[0][0]).toMatchObject({ txSummary: props.txSummary })
  })

  it('should hand the review the rules that the queued transaction requested', () => {
    const requestedConfigurations = configurations()
    render(<ConfirmAllowlistFlow {...flowProps()} requestedConfigurations={requestedConfigurations} />)

    renderReviewStep()

    expect(mockReview.mock.calls[0][0]).toMatchObject({ requestedConfigurations, cancelled: undefined })
  })

  it('should, on a queued cancel, hand the review the change that the cancel stops', () => {
    const cancelled: CancelAllowlistRequest = {
      change: 'edit',
      root: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
      configurations: configurations(),
    }
    render(<ConfirmAllowlistFlow {...flowProps()} cancelled={cancelled} />)

    renderReviewStep()

    expect(mockReview.mock.calls[0][0]).toMatchObject({ cancelled })
  })

  it('should, on a queued setup, hand the review the tokens that tell what it blocks', () => {
    const allowlistTokens = { spendingLimitTokens: [], allowedTokens: [fakerChecksummedAddress()] }
    render(<ConfirmAllowlistFlow {...flowProps()} allowlistTokens={allowlistTokens} />)

    renderReviewStep()

    expect(mockReview.mock.calls[0][0]).toMatchObject({ allowlistTokens })
  })
})
