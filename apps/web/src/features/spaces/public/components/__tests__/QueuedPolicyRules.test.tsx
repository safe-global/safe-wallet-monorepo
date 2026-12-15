import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createInvalidateRootTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { mockChainId, mockHasFeature, mockSafeInfo } from '@/tests/mocks/hooks'
import { render, screen } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import QueuedPolicyRules from '../QueuedPolicyRules'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useSafeInfo')
jest.mock('@/hooks/useChains')
jest.mock('@/hooks/useSpendingLimitTokenOptions', () => ({
  __esModule: true,
  default: () => ({ options: [] }),
}))

const CHAIN_ID = '11155111'

const renderForGuardCall = () => {
  const { to, data } = createInvalidateRootTx(
    getPolicyGuardAddress(CHAIN_ID) ?? '',
    faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  )
  const safeTx = safeTxBuilder()
    .with({ data: safeTxDataBuilder().with({ to, value: '0', data, operation: 0 }).build() })
    .build()

  return render(
    <SafeTxContext.Provider value={{ safeTx } as unknown as SafeTxContextParams}>
      <QueuedPolicyRules />
    </SafeTxContext.Provider>,
  )
}

describe('QueuedPolicyRules (public)', () => {
  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockSafeInfo()
  })

  it('lists the calls of a transaction to a known guard when the chain has the allowlist flag on', async () => {
    mockHasFeature(true)

    renderForGuardCall()

    expect(await screen.findByTestId('action-item')).toHaveTextContent('invalidateRoot')
  })

  it('renders nothing when the chain has the allowlist flag off', () => {
    mockHasFeature(false)

    const { container } = renderForGuardCall()

    expect(container).toBeEmptyDOMElement()
  })
})
