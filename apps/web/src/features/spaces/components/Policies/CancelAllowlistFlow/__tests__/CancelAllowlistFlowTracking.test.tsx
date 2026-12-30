import type { MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { render } from '@/tests/test-utils'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import CancelAllowlistFlow, { type CancelAllowlistFlowData } from '..'

vi.mock('@/components/tx-flow/TxFlow', () => ({ TxFlow: vi.fn(() => null) }))
vi.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockTxFlow = TxFlow as MockedFunction<typeof TxFlow>

const flowData = (change: CancelAllowlistFlowData['change']): CancelAllowlistFlowData => ({
  chainId: faker.string.numeric(5),
  safeAddress: faker.finance.ethereumAddress(),
  guardAddress: faker.finance.ethereumAddress(),
  change,
  root: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
})

describe('CancelAllowlistFlow tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    ['edit', false],
    ['removal', false],
    ['edit', true],
  ] as const)('tracks the signed cancel of a requested %s once, executed: %s', (change, isExecuted) => {
    const data = flowData(change)
    render(<CancelAllowlistFlow {...data} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId: 'tx', isExecuted, data })

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.RECIPIENT_ALLOWLIST_CANCEL_SIGNED, {
      [MixpanelEventParams.CHAIN_ID]: data.chainId,
      [MixpanelEventParams.CHANGE_TYPE]: change,
      [MixpanelEventParams.IS_EXECUTED]: isExecuted,
    })
  })

  it('tracks nothing when the cancel is only added to a batch', () => {
    const data = flowData('edit')
    render(<CancelAllowlistFlow {...data} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ isExecuted: false, data })

    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('tells the caller about the submitted cancel after tracking it', () => {
    const data = flowData('removal')
    const onSubmit = vi.fn()
    render(<CancelAllowlistFlow {...data} onSubmit={onSubmit} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId: 'tx', isExecuted: false, data })

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ txId: 'tx', isExecuted: false }))
  })
})
