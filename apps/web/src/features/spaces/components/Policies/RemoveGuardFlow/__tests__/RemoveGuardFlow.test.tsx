import { faker } from '@faker-js/faker'
import { render } from '@/tests/test-utils'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import RemoveGuardFlow, { type RemoveGuardFlowProps } from '..'

jest.mock('@/components/tx-flow/TxFlow', () => ({ TxFlow: jest.fn(() => null) }))
jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: jest.fn(),
}))

const mockTxFlow = TxFlow as jest.MockedFunction<typeof TxFlow>

describe('RemoveGuardFlow', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it.each([false, true])('tracks the signed guard removal once, with its chain, executed: %s', (isExecuted) => {
    const props: RemoveGuardFlowProps = {
      chainId: faker.string.numeric(5),
      safeAddress: faker.finance.ethereumAddress(),
    }
    render(<RemoveGuardFlow {...props} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId: 'tx', isExecuted, data: props })

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.POLICY_GUARD_REMOVAL_SIGNED, {
      [MixpanelEventParams.CHAIN_ID]: props.chainId,
      [MixpanelEventParams.IS_EXECUTED]: isExecuted,
    })
  })
})
