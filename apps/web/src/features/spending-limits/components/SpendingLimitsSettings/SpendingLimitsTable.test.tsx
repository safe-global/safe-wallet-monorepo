import { render, screen } from '@/tests/test-utils'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { mockRole } from '@/tests/mocks/roles'
import { spendingLimitStateBuilder } from '@/tests/builders/spendingLimits'
import { SpendingLimitsTable } from './SpendingLimitsTable'

vi.mock('@/hooks/wallets/useWallet')
vi.mock('@/hooks/useIsSafeOwner')
vi.mock('@/hooks/useIsWrongChain')
vi.mock('@/hooks/useProposers')
vi.mock('@/hooks/useIsNestedSafeOwner')
vi.mock('@/hooks/coreSDK/safeCoreSDK')
vi.mock('@/hooks/useSafeInfo')

vi.mock('../../public/hooks/useIsOnlySpendingLimitBeneficiary', async () => ({
  ...(await vi.importActual('../../public/hooks/useIsOnlySpendingLimitBeneficiary')),
  default: vi.fn(),
}))

const renderTable = (spendingLimits = [spendingLimitStateBuilder().build()]) =>
  render(<SpendingLimitsTable spendingLimits={spendingLimits} isLoading={false} />)

describe('SpendingLimitsTable', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSafeInfo({ deployed: true })
  })

  it.each(['owner', 'proposer', 'nestedOwner'] as const)('enables the delete button for %s', (role) => {
    mockRole(role)

    renderTable()

    expect(screen.getByTestId('delete-btn')).toBeEnabled()
  })

  it.each(['nonOwner', 'spendingLimitBeneficiary', 'disconnected'] as const)(
    'disables the delete button for %s',
    (role) => {
      mockRole(role)

      renderTable()

      expect(screen.getByTestId('delete-btn')).toBeDisabled()
    },
  )

  it('shows One-time for a spending limit without a reset period', () => {
    renderTable([spendingLimitStateBuilder().with({ resetTimeMin: '0' }).build()])

    expect(screen.getByTestId('reset-time')).toHaveTextContent('One-time')
  })
})
