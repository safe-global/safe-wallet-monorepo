import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { TxFlowType } from '@/services/analytics/types'
import ReviewRemoveAllowlist from '../ReviewRemoveAllowlist'
import RemoveAllowlistFlow, { type RemoveAllowlistFlowData } from '..'

jest.mock('@/components/tx-flow/TxFlow', () => ({ TxFlow: jest.fn(() => <div data-testid="tx-flow" />) }))
jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children, initial }: { children: React.ReactNode; initial?: { safeAddress: string } }) => (
    <div data-testid="safe-scope" data-safe={initial?.safeAddress}>
      {children}
    </div>
  ),
}))
jest.mock('../ReviewRemoveAllowlist', () => ({ __esModule: true, default: () => null }))

const mockTxFlow = TxFlow as jest.MockedFunction<typeof TxFlow>

const flowData = (): RemoveAllowlistFlowData => ({
  chainId: '11155111',
  safeAddress: faker.finance.ethereumAddress(),
  guardAddress: faker.finance.ethereumAddress(),
  rules: [{ tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] }],
})

describe('RemoveAllowlistFlow', () => {
  beforeEach(() => jest.clearAllMocks())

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

  it('stores its configuration request once signed, and is not batchable', () => {
    render(<RemoveAllowlistFlow {...flowData()} />)

    expect(mockTxFlow.mock.calls[0][0]).toMatchObject({ onSubmit: expect.any(Function), isBatchable: false })
  })
})
