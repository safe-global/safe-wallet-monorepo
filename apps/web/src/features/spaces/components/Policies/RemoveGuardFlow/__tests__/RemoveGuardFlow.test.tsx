import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { TxFlowType } from '@/services/analytics/types'
import ReviewRemoveGuard from '../ReviewRemoveGuard'
import RemoveGuardFlow, { type RemoveGuardFlowProps } from '..'

jest.mock('@/components/tx-flow/TxFlow', () => ({ TxFlow: jest.fn(() => <div data-testid="tx-flow" />) }))
jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children, initial }: { children: React.ReactNode; initial?: { safeAddress: string } }) => (
    <div data-testid="safe-scope" data-safe={initial?.safeAddress}>
      {children}
    </div>
  ),
}))
jest.mock('../ReviewRemoveGuard', () => ({ __esModule: true, default: () => null }))

const mockTxFlow = TxFlow as jest.MockedFunction<typeof TxFlow>

const flowProps = (): RemoveGuardFlowProps => ({ chainId: '11155111', safeAddress: faker.finance.ethereumAddress() })

describe('RemoveGuardFlow', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('reviews the guard removal in the scope of its Safe', () => {
    const props = flowProps()
    render(<RemoveGuardFlow {...props} />)

    expect(screen.getByTestId('safe-scope')).toHaveAttribute('data-safe', props.safeAddress)
    expect(mockTxFlow.mock.calls[0][0]).toMatchObject({
      ReviewTransactionComponent: ReviewRemoveGuard,
      eventCategory: TxFlowType.REMOVE_SPACE_POLICY_GUARD,
      initialData: props,
    })
  })

  it('should, once its transaction is signed, tell the caller which transaction was submitted', () => {
    const props = flowProps()
    const txId = `multisig_${props.safeAddress}_${faker.string.hexadecimal({ length: 64, casing: 'lower' })}`
    const onSubmit = jest.fn()
    render(<RemoveGuardFlow {...props} onSubmit={onSubmit} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId, isExecuted: false, data: props })

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ txId, isExecuted: false }))
  })

  it('should keep the submit callback out of the data its review reads', () => {
    const props = flowProps()
    render(<RemoveGuardFlow {...props} onSubmit={jest.fn()} />)

    expect(mockTxFlow.mock.calls[0][0].initialData).toEqual(props)
  })
})
