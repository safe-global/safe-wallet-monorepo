import { render } from '@/tests/test-utils'
import SafeSelectorTriggerContent from '../components/SafeSelectorTriggerContent'
import * as useIsHypernativeGuard from '@/features/hypernative/public/hooks/useIsHypernativeGuard'
import type { SafeItemData } from '@safe-global/views/features/spaces/components/SafeSelectorDropdown/types'

vi.mock('@/features/hypernative/public/hooks/useIsHypernativeGuard')
// Render the real tooltip, not the lazy wrapper
vi.mock('@/features/hypernative/public/components/SafeHeaderHnTooltip', async () => ({
  default: (await vi.importActual('@/features/hypernative/components/SafeHeaderHnTooltip/SafeHeaderHnTooltip'))
    .SafeHeaderHnTooltip,
}))

vi.mock('@/hooks/useChains', () => ({
  default: vi.fn(() => ({ configs: [] })),
  useChain: vi.fn(() => undefined),
}))

vi.mock('@/hooks/useSafeDisplayName', () => ({
  useSafeDisplayName: vi.fn(() => ''),
}))

vi.mock('../components/SafeBalanceBlock', () => ({ default: () => null }))
vi.mock('@/components/common/AccountRow/CopyAddressButton', () => ({ default: () => null }))
vi.mock('@safe-global/views/components/common/AccountRow/ExplorerLinkButton', () => ({
  default: () => null,
}))
vi.mock('@/components/settings/EnvironmentVariables/EnvHintButton', () => ({ default: () => null }))

const SELECTED_CHAIN_ID = '1'

const selectedItem: SafeItemData = {
  id: `eth:0x0000000000000000000000000000000000005AFE`,
  name: '',
  address: '0x0000000000000000000000000000000000005AFE',
  threshold: 1,
  owners: 1,
  balance: '100',
  chains: [{ chainId: SELECTED_CHAIN_ID, chainName: 'Ethereum', chainLogoUri: null, shortName: 'eth' }],
}

describe('SafeSelectorTriggerContent', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.spyOn(useIsHypernativeGuard, 'useIsHypernativeGuard').mockReturnValue({
      isHypernativeGuard: false,
      loading: false,
    })
  })

  it('renders the Hypernative shield icon when the active Safe has a Hypernative guard', () => {
    vi.spyOn(useIsHypernativeGuard, 'useIsHypernativeGuard').mockReturnValue({
      isHypernativeGuard: true,
      loading: false,
    })

    const { container } = render(
      <SafeSelectorTriggerContent selectedItem={selectedItem} selectedChainId={SELECTED_CHAIN_ID} />,
    )

    expect(container.querySelector('[class*="shield-lines"]')).not.toBeNull()
  })

  it('does not render the Hypernative shield icon when the active Safe has no Hypernative guard', () => {
    const { container } = render(
      <SafeSelectorTriggerContent selectedItem={selectedItem} selectedChainId={SELECTED_CHAIN_ID} />,
    )

    expect(container.querySelector('[class*="shield-lines"]')).toBeNull()
  })
})
