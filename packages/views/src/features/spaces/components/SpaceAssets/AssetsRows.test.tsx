import type { ReactElement, ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { render, screen } from '@/tests/test-utils'
import { AssetHoldingRow, type AssetHolder } from './AssetsRows'
import SpaceAssetsTable from './SpaceAssetsTable'

jest.mock('@safe-global/views/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ render: element }: { render: ReactElement }) => element,
  TooltipContent: ({ children }: { children: ReactNode }) => <span data-testid="tooltip-content">{children}</span>,
}))

const ETHEREUM = { chainId: '1', chainName: 'Ethereum', chainLogoUri: null, shortName: 'eth' }
const SAFE_HREF = '/home?safe=eth:0x1'

const holderOf = (overrides: Partial<AssetHolder>): AssetHolder => ({
  address: faker.finance.ethereumAddress(),
  chains: [ETHEREUM],
  balance: '1 ETH',
  value: '$ 2,000',
  networks: [],
  ...overrides,
})

const renderHolder = (holder: AssetHolder) =>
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
        holders={[holder]}
        expanded
      />
    </SpaceAssetsTable>,
  )

const holderName = () => screen.getByTestId('space-assets-holder-name')
const tooltips = () => screen.getAllByTestId('tooltip-content').map((tooltip) => tooltip.textContent)

describe('AssetHoldingRow holders', () => {
  it('links a named Safe and reveals its full name when it is cut off', () => {
    const name = faker.lorem.words(12)
    renderHolder(holderOf({ name, href: SAFE_HREF }))

    expect(screen.getByTestId('space-assets-holder-link')).toHaveTextContent(name)
    expect(holderName()).toHaveTextContent(name)
    expect(tooltips()).toContain(name)
  })

  it('links a Safe without a name by its short address and reveals the full address', () => {
    const address = faker.finance.ethereumAddress()
    renderHolder(holderOf({ address, href: SAFE_HREF }))

    expect(holderName()).toHaveTextContent(shortenAddress(address))
    expect(screen.getByTestId('space-assets-holder-link')).toContainElement(holderName())
    expect(tooltips()).toContain(address)
  })

  it('reveals the full name of a Safe without a link when it is cut off', () => {
    const name = faker.lorem.words(12)
    renderHolder(holderOf({ name }))

    expect(screen.queryByTestId('space-assets-holder-link')).not.toBeInTheDocument()
    expect(holderName()).toHaveTextContent(name)
    expect(tooltips()).toContain(name)
  })

  it('reveals the full address of a Safe without a name or a link', () => {
    const address = faker.finance.ethereumAddress()
    renderHolder(holderOf({ address }))

    expect(screen.queryByTestId('space-assets-holder-link')).not.toBeInTheDocument()
    expect(holderName()).toHaveTextContent(shortenAddress(address))
    expect(tooltips()).toContain(address)
  })
})
