import type { Collectible } from '@safe-global/store/gateway/AUTO_GENERATED/collectibles'
import { chainBuilder } from '@/tests/builders/chains'
import { collectibleBuilder } from '@/tests/builders/collectibles'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { mockRole, type TestRole } from '@/tests/mocks/roles'
import { render, screen } from '@/tests/test-utils'
import NftSendForm from '.'

vi.mock('@/hooks/wallets/useWallet')
vi.mock('@/hooks/useIsSafeOwner')
vi.mock('@/hooks/useIsWrongChain')
vi.mock('@/hooks/useProposers')
vi.mock('@/hooks/useIsNestedSafeOwner')
vi.mock('@/hooks/coreSDK/safeCoreSDK')
vi.mock('@/hooks/useSafeInfo')

vi.mock('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary', async () => ({
  ...(await vi.importActual('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary')),
  default: vi.fn(),
}))

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: vi.fn(() => chainBuilder().build()),
}))

const NO_NFTS: Collectible[] = []

const SELECTION = {
  'one NFT selected': [collectibleBuilder().build()],
  'no NFT selected': NO_NFTS,
}

type Selection = keyof typeof SELECTION

describe('NftSendForm role gating', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSafeInfo({ deployed: true })
  })

  it.each<{ role: TestRole; selection: Selection; disabled: boolean }>([
    { role: 'owner', selection: 'one NFT selected', disabled: false },
    { role: 'owner', selection: 'no NFT selected', disabled: true },
    { role: 'nonOwner', selection: 'one NFT selected', disabled: true },
    { role: 'disconnected', selection: 'one NFT selected', disabled: true },
  ])('sets disabled=$disabled for a $role with $selection', ({ role, selection, disabled }) => {
    mockRole(role)

    render(<NftSendForm selectedNfts={SELECTION[selection]} />)

    expect(screen.getByRole('button', { name: /^Send/ })).toHaveProperty('disabled', disabled)
  })
})
