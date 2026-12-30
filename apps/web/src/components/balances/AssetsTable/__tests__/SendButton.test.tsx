import type { SpendingLimitState } from '@safe-global/views/features/spending-limits/types'
import { tokenInfoBuilder } from '@/tests/builders/balances'
import { chainBuilder } from '@/tests/builders/chains'
import { spendingLimitStateBuilder } from '@/tests/builders/spendingLimits'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import useSpendingLimits from '@/features/spending-limits/public/hooks/useSpendingLimits'
import { mockRole, type TestRole } from '@/tests/mocks/roles'
import { render, screen } from '@/tests/test-utils'
import SendButton from '../SendButton'

vi.mock('@/hooks/wallets/useWallet')
vi.mock('@/hooks/useIsSafeOwner')
vi.mock('@/hooks/useIsWrongChain')
vi.mock('@/hooks/useProposers')
vi.mock('@/hooks/useIsNestedSafeOwner')
vi.mock('@/hooks/coreSDK/safeCoreSDK')
vi.mock('@/hooks/useSafeInfo')
vi.mock('@/features/spending-limits/public/hooks/useSpendingLimits')

vi.mock('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary', async () => ({
  ...(await vi.importActual('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary')),
  default: vi.fn(),
}))

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: vi.fn(() => chainBuilder().build()),
}))

const sentToken = tokenInfoBuilder().build()

const LIMITED_TOKEN = {
  'no spending limit': undefined,
  'a spending limit for this token': sentToken,
  'a spending limit for another token': tokenInfoBuilder().build(),
}

type Limit = keyof typeof LIMITED_TOKEN

const spendingLimitsOf = (beneficiary: string | undefined, limit: Limit): SpendingLimitState[] => {
  const token = LIMITED_TOKEN[limit]
  if (!beneficiary || !token) {
    return []
  }
  const spendingLimit = spendingLimitStateBuilder().build()
  return [{ ...spendingLimit, beneficiary, token: { ...spendingLimit.token, address: token.address } }]
}

const renderSendButton = (spendingLimits: SpendingLimitState[]) => {
  vi.mocked(useSpendingLimits).mockReturnValue({ spendingLimits, loading: false })
  return render(<SendButton tokenInfo={sentToken} />)
}

describe('SendButton role gating', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSafeInfo({ deployed: true })
  })

  it.each<{ role: TestRole; limit: Limit; disabled: boolean }>([
    { role: 'owner', limit: 'no spending limit', disabled: false },
    { role: 'proposer', limit: 'no spending limit', disabled: false },
    { role: 'spendingLimitBeneficiary', limit: 'a spending limit for this token', disabled: false },
    { role: 'spendingLimitBeneficiary', limit: 'a spending limit for another token', disabled: true },
    { role: 'nonOwner', limit: 'no spending limit', disabled: true },
    { role: 'disconnected', limit: 'no spending limit', disabled: true },
  ])('sets disabled=$disabled for a $role with $limit', ({ role, limit, disabled }) => {
    const wallet = mockRole(role)

    renderSendButton(spendingLimitsOf(wallet?.address, limit))

    expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', disabled)
  })
})
