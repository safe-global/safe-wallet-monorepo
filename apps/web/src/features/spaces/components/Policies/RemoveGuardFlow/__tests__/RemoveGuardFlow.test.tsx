import type { MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { TxFlowType } from '@/services/analytics/types'
import ReviewRemoveGuard from '../ReviewRemoveGuard'
import RemoveGuardFlow, { type RemoveGuardFlowProps } from '..'

vi.mock('@/components/tx-flow/TxFlow', () => ({ TxFlow: vi.fn(() => <div data-testid="tx-flow" />) }))
vi.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children, initial }: { children: React.ReactNode; initial?: { safeAddress: string } }) => (
    <div data-testid="safe-scope" data-safe={initial?.safeAddress}>
      {children}
    </div>
  ),
}))
vi.mock('../ReviewRemoveGuard', () => ({ default: () => null }))
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockTxFlow = TxFlow as MockedFunction<typeof TxFlow>

const flowProps = (): RemoveGuardFlowProps => ({ chainId: '11155111', safeAddress: faker.finance.ethereumAddress() })

describe('RemoveGuardFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([false, true])('tracks the signed guard removal once, with its chain, executed: %s', (isExecuted) => {
    const props = flowProps()
    render(<RemoveGuardFlow {...props} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId: 'tx', isExecuted, data: props })

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.POLICY_GUARD_REMOVAL_SIGNED, {
      [MixpanelEventParams.CHAIN_ID]: props.chainId,
      [MixpanelEventParams.IS_EXECUTED]: isExecuted,
    })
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
    const onSubmit = vi.fn()
    render(<RemoveGuardFlow {...props} onSubmit={onSubmit} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId, isExecuted: false, data: props })

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ txId, isExecuted: false }))
  })

  it('should keep the submit callback out of the data its review reads', () => {
    const props = flowProps()
    render(<RemoveGuardFlow {...props} onSubmit={vi.fn()} />)

    expect(mockTxFlow.mock.calls[0][0].initialData).toEqual(props)
  })
})
