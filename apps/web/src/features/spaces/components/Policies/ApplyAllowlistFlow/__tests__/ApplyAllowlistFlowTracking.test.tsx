import type { MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { render } from '@/tests/test-utils'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import ApplyAllowlistFlow, { type ApplyAllowlistFlowData } from '..'

vi.mock('@/components/tx-flow/TxFlow', () => ({ TxFlow: vi.fn(() => null) }))
vi.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockTxFlow = TxFlow as MockedFunction<typeof TxFlow>

const flowData = (operation: ApplyAllowlistFlowData['operation']): ApplyAllowlistFlowData => ({
  chainId: faker.string.numeric(5),
  safeAddress: faker.finance.ethereumAddress(),
  guardAddress: faker.finance.ethereumAddress(),
  operation,
  configurations: [],
})

describe('ApplyAllowlistFlow tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    ['create', 'setup'],
    ['update', 'edit'],
    ['remove', 'removal'],
  ] as const)('tracks the signed apply of a %s request once, as a %s change', (operation, changeType) => {
    const data = flowData(operation)
    render(<ApplyAllowlistFlow {...data} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId: 'tx', isExecuted: false, data })

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.RECIPIENT_ALLOWLIST_APPLY_SIGNED, {
      [MixpanelEventParams.CHAIN_ID]: data.chainId,
      [MixpanelEventParams.CHANGE_TYPE]: changeType,
      [MixpanelEventParams.IS_EXECUTED]: false,
    })
  })

  it('tracks nothing when the apply is only added to a batch', () => {
    const data = flowData('update')
    render(<ApplyAllowlistFlow {...data} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ isExecuted: false, data })

    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('tracks an apply executed on signing as executed', () => {
    const data = flowData('update')
    render(<ApplyAllowlistFlow {...data} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId: 'tx', isExecuted: true, data })

    expect(trackEvent).toHaveBeenCalledWith(
      POLICY_EVENTS.RECIPIENT_ALLOWLIST_APPLY_SIGNED,
      expect.objectContaining({ [MixpanelEventParams.IS_EXECUTED]: true }),
    )
  })
})
