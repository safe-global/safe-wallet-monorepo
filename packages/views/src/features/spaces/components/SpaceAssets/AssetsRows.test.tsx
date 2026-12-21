import { faker } from '@faker-js/faker'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { render, screen } from '@/tests/test-utils'
import { AssetHoldingRow, type AssetHolder } from './AssetsRows'
import SpaceAssetsTable from './SpaceAssetsTable'

const ETHEREUM = { chainId: '1', chainName: 'Ethereum', chainLogoUri: null, shortName: 'eth' }

const holderOf = (overrides: Partial<AssetHolder>): AssetHolder => ({
  address: faker.finance.ethereumAddress(),
  chains: [ETHEREUM],
  balance: '1 ETH',
  value: '$ 2,000',
  networks: [],
  ...overrides,
})

const renderHolders = (holders: AssetHolder[]) =>
  render(
    <SpaceAssetsTable>
      <AssetHoldingRow
        logo={null}
        title="Ether"
        symbol="ETH"
        chains={[ETHEREUM]}
        price="$ 2,000"
        balance="2 ETH"
        value="$ 4,000"
        holders={holders}
        expanded
      />
    </SpaceAssetsTable>,
  )

describe('AssetHoldingRow holders', () => {
  it('shows the full name of a Safe that opens on a click on hover', () => {
    const name = faker.lorem.words(12)
    renderHolders([holderOf({ name, href: '/home?safe=eth:0x1' })])

    expect(screen.getByTestId('space-assets-holder-link')).toHaveAttribute('title', name)
  })

  it('shows the full address of a Safe without a name on hover', () => {
    const address = faker.finance.ethereumAddress()
    renderHolders([holderOf({ address, href: '/home?safe=eth:0x1' })])

    const link = screen.getByTestId('space-assets-holder-link')
    expect(link.textContent).toBe(shortenAddress(address))
    expect(link).toHaveAttribute('title', address)
  })

  it('shows the full name of a Safe without a link on hover', () => {
    const name = faker.lorem.words(12)
    renderHolders([holderOf({ name })])

    expect(screen.queryByTestId('space-assets-holder-link')).not.toBeInTheDocument()
    expect(screen.getByTitle(name)).toHaveTextContent(name)
  })

  it('shows the full address of a Safe without a name or a link on hover', () => {
    const address = faker.finance.ethereumAddress()
    renderHolders([holderOf({ address })])

    expect(screen.getByTitle(address)).toHaveTextContent(shortenAddress(address))
  })
})
