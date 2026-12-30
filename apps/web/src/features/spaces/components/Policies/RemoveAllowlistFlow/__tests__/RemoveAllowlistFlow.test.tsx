import type { MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { TxFlowType } from '@/services/analytics/types'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { useSaveAllowlistConfiguration } from '../../hooks/useSaveAllowlistConfiguration'
import ReviewRemoveAllowlist from '../ReviewRemoveAllowlist'
import RemoveAllowlistFlow, { type RemoveAllowlistFlowData } from '..'

vi.mock('@/components/tx-flow/TxFlow', () => ({ TxFlow: vi.fn(() => <div data-testid="tx-flow" />) }))
vi.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children, initial }: { children: React.ReactNode; initial?: { safeAddress: string } }) => (
    <div data-testid="safe-scope" data-safe={initial?.safeAddress}>
      {children}
    </div>
  ),
}))
vi.mock('../ReviewRemoveAllowlist', () => ({ default: () => null }))
vi.mock('../../hooks/useSaveAllowlistConfiguration', () => ({ useSaveAllowlistConfiguration: vi.fn() }))
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockTxFlow = TxFlow as MockedFunction<typeof TxFlow>
const save = vi.fn()
const hash = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })

const flowData = (): RemoveAllowlistFlowData => ({
  chainId: '11155111',
  safeAddress: faker.finance.ethereumAddress(),
  guardAddress: faker.finance.ethereumAddress(),
  rules: [{ tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] }],
})

describe('RemoveAllowlistFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useSaveAllowlistConfiguration).mockReturnValue({ save, fail: vi.fn() })
  })

  it('reviews the removal in the scope of its Safe', () => {
    const data = flowData()
    render(<RemoveAllowlistFlow {...data} />)

    expect(screen.getByTestId('safe-scope')).toHaveAttribute('data-safe', data.safeAddress)
    expect(mockTxFlow.mock.calls[0][0]).toMatchObject({
      ReviewTransactionComponent: ReviewRemoveAllowlist,
      eventCategory: TxFlowType.REMOVE_SPACE_RECIPIENT_ALLOWLIST,
      initialData: data,
    })
  })

  it('is not batchable, since a batched transaction has no safeTxHash to store its requests against', () => {
    render(<RemoveAllowlistFlow {...flowData()} />)

    expect(mockTxFlow.mock.calls[0][0]).toMatchObject({ isBatchable: false })
  })

  it('should, once its transaction is signed, store the one configuration request of the removal with its safeTxHash', () => {
    const data = flowData()
    const requests = [{ configurations: [], root: hash() }]
    const safeTxHash = hash()
    render(<RemoveAllowlistFlow {...data} />)
    const { onSubmit } = mockTxFlow.mock.calls[0][0]

    onSubmit?.({
      txId: `multisig_${data.safeAddress}_${safeTxHash}`,
      isExecuted: false,
      data: { ...data, configurationRequests: requests },
    })

    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith(requests[0].configurations, safeTxHash)
  })

  it.each([false, true])('tracks the signed removal once, with its chain, executed: %s', (isExecuted) => {
    const data = flowData()
    render(<RemoveAllowlistFlow {...data} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({ txId: 'tx', isExecuted, data })

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.RECIPIENT_ALLOWLIST_REMOVAL_SIGNED, {
      [MixpanelEventParams.CHAIN_ID]: data.chainId,
      [MixpanelEventParams.IS_EXECUTED]: isExecuted,
    })
  })

  it('should, once its transaction is signed, tell the caller which transaction was submitted', () => {
    const data = flowData()
    const txId = `multisig_${data.safeAddress}_${hash()}`
    const onSubmit = vi.fn()
    render(<RemoveAllowlistFlow {...data} onSubmit={onSubmit} />)

    mockTxFlow.mock.calls[0][0].onSubmit?.({
      txId,
      isExecuted: false,
      data: { ...data, configurationRequests: [{ configurations: [], root: hash() }] },
    })

    expect(onSubmit).toHaveBeenCalledWith({ txId, isExecuted: false })
  })

  it('should keep the submit callback out of the data its review reads', () => {
    const data = flowData()
    render(<RemoveAllowlistFlow {...data} onSubmit={vi.fn()} />)

    expect(mockTxFlow.mock.calls[0][0].initialData).toEqual(data)
  })
})
