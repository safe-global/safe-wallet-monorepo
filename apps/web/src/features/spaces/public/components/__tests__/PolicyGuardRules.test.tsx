import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createInvalidateRootTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { mockChainId, mockHasFeature, mockSafeInfo } from '@/tests/mocks/hooks'
import { render, screen } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import PolicyGuardRules from '../PolicyGuardRules'

vi.mock('@/hooks/useChainId')
vi.mock('@/hooks/useSafeInfo')
vi.mock('@/hooks/useChains')
vi.mock('@/hooks/useSpendingLimitTokenOptions', () => ({
  default: () => ({ options: [] }),
}))

const CHAIN_ID = '11155111'

const renderForGuardCall = () =>
  render(
    <PolicyGuardRules
      transaction={createInvalidateRootTx(
        getPolicyGuardAddress(CHAIN_ID) ?? '',
        faker.string.hexadecimal({ length: 64, casing: 'lower' }),
      )}
    />,
  )

describe('PolicyGuardRules (public)', () => {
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
