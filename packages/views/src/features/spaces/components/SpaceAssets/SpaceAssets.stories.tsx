import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { SearchInput } from '@safe-global/views/components/ui/search-input'
import { FiatChange } from '@safe-global/views/components/balances/AssetsTable/FiatChange'
import AssetLogo from './AssetLogo'
import { AssetHoldingRow, AssetsNoteRow, type AssetHolder } from './AssetsRows'
import SpaceAssetsTable from './SpaceAssetsTable'
import SpaceAssetsToolbar from './SpaceAssetsToolbar'
import SpaceAssetsTotals from './SpaceAssetsTotals'
import { SpaceAssetsEmpty, SpaceAssetsLoadError, SpaceAssetsNoMatches } from './SpaceAssetsStates'

const TREASURY = '0x8675B754342754A30A2AeF474D114d8460bca19b'
const OPERATIONS = '0xa77dE01e157F9f57c7c4A326eEeaF0BDD2CFcd01'
const ETHEREUM = { chainId: '1', chainName: 'Ethereum', chainLogoUri: null, shortName: 'eth' }
const GNOSIS = { chainId: '100', chainName: 'Gnosis Chain', chainLogoUri: null, shortName: 'gno' }
const BASE = { chainId: '8453', chainName: 'Base', chainLogoUri: null, shortName: 'base' }

const ETH_HOLDERS: AssetHolder[] = [
  {
    address: TREASURY,
    name: 'Treasury of the Workspace that pays every contributor and vendor',
    href: '#treasury',
    chains: [ETHEREUM, BASE],
    balance: '3 ETH',
    share: { label: '85.71%', ratio: 0.8571 },
    value: '$ 3,272.79',
    networks: [
      { chain: ETHEREUM, balance: '2 ETH', share: { label: '57.14%', ratio: 0.5714 }, value: '$ 2,181.86' },
      { chain: BASE, balance: '1 ETH', share: { label: '28.57%', ratio: 0.2857 }, value: '$ 1,090.93' },
    ],
  },
  {
    address: OPERATIONS,
    href: '#operations',
    chains: [ETHEREUM],
    balance: '0.5 ETH',
    share: { label: '14.29%', ratio: 0.1429 },
    value: '$ 545.63',
    networks: [{ chain: ETHEREUM, balance: '0.5 ETH', share: { label: '14.29%', ratio: 0.1429 }, value: '$ 545.63' }],
  },
]

const meta = {
  title: 'Features/Spaces/Assets/Views',
  parameters: { layout: 'padded' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** The Assets tab: each token once, summed across Safes and networks, with the networks holding it */
export const AssetsTab: Story = {
  render: () => (
    <SpaceAssetsTable>
      <AssetHoldingRow
        logo={<AssetLogo />}
        title="Safe Token"
        subtitle="SAFE · 1 Safe"
        symbol="SAFE"
        chains={[ETHEREUM]}
        price="$ 0.19"
        balance="50,000 SAFE"
        weight="53.32%"
        value="$ 9,500"
      />
      <AssetHoldingRow
        logo={<AssetLogo />}
        title="USD Coin"
        subtitle="USDC · 1 Safe"
        symbol="USDC"
        chains={[ETHEREUM, GNOSIS]}
        price="$ 1.00"
        balance="4,500 USDC"
        weight="25.26%"
        value="$ 4,500.12"
        change={<FiatChange change="-0.02" inline />}
      />
      <AssetHoldingRow
        logo={<AssetLogo />}
        title="Ether"
        subtitle="ETH · 2 Safes"
        symbol="ETH"
        chains={[ETHEREUM, BASE]}
        price="$ 1,091.00"
        balance="3.5 ETH"
        weight="21.43%"
        value="$ 3,818.42"
        change={<FiatChange change="2.31" inline />}
        holders={ETH_HOLDERS}
        onToggle={fn()}
      />
      <AssetsNoteRow isLoading>Loading the assets of 3 more Safe networks…</AssetsNoteRow>
    </SpaceAssetsTable>
  ),
}

/** The Positions tab, with a debt as a negative share of what is held */
export const PositionsTab: Story = {
  render: () => (
    <SpaceAssetsTable>
      <AssetHoldingRow
        logo={<AssetLogo />}
        title="USD Coin"
        subtitle="USDC · Lending protocol · Deposited · 1 Safe"
        symbol="USDC"
        chains={[ETHEREUM]}
        price="$ 1.00"
        balance="1,000 USDC"
        weight="100.00%"
        value="$ 1,000"
      />
      <AssetHoldingRow
        logo={<AssetLogo />}
        title="GHO"
        subtitle="GHO · Lending protocol · Debt · 1 Safe"
        symbol="GHO"
        chains={[ETHEREUM]}
        price="$ 1.00"
        balance="-200 GHO"
        weight="-20.00%"
        value="-$ 200"
      />
    </SpaceAssetsTable>
  ),
}

/** An asset opened on its Safes, each with its share of the asset, and a Safe on two networks listing both */
export const ExpandedRow: Story = {
  render: () => (
    <SpaceAssetsTable>
      <AssetHoldingRow
        logo={<AssetLogo />}
        title="Ether"
        subtitle="ETH · 2 Safes"
        symbol="ETH"
        chains={[ETHEREUM, BASE]}
        price="$ 1,091.00"
        balance="3.5 ETH"
        weight="100.00%"
        value="$ 3,818.42"
        change={<FiatChange change="2.31" inline />}
        holders={ETH_HOLDERS}
        expanded
        onToggle={fn()}
      />
    </SpaceAssetsTable>
  ),
}

export const Totals: Story = {
  render: () => (
    <SpaceAssetsTotals total="$ 140,750" tokens="$ 109,150" positions="$ 31,600" isLoading={false} isPartial={false} />
  ),
}

/** Some networks failed, so the totals say they leave them out */
export const TotalsPartial: Story = {
  render: () => (
    <SpaceAssetsTotals total="$ 100,750" tokens="$ 69,150" positions="$ 31,600" isLoading={false} isPartial />
  ),
}

/** Always skeletons: the totals wait for every shown network */
export const TotalsLoading: Story = {
  tags: ['skip-visual-test'],
  render: () => <SpaceAssetsTotals total="" tokens="" positions="" isLoading isPartial={false} />,
}

export const ToolbarWithFilters: Story = {
  render: () => (
    <SpaceAssetsToolbar
      safe={{
        options: [{ safeAddress: TREASURY, name: 'Treasury', count: 2, checked: true }],
        note: 'Sorted as in your Safe accounts',
        onToggle: fn(),
      }}
      network={{
        options: [
          { chainId: '1', name: 'Ethereum', count: 1, checked: false },
          { chainId: '100', name: 'Gnosis Chain', count: 1, checked: true },
        ],
        onToggle: fn(),
      }}
      chips={{ safes: [{ safeAddress: TREASURY, name: 'Treasury' }], networkNames: ['Gnosis Chain'] }}
      onRemove={fn()}
      onClear={fn()}
      search={
        <SearchInput
          aria-label="Search assets"
          placeholder="Assets, Safes, networks, protocols…"
          className="min-w-0 flex-1"
        />
      }
      tokens={{
        hideDust: true,
        onToggleHideDust: fn(),
        dustThreshold: 0.01,
        allTokens: { showAll: false, onToggleShowAll: fn(), learnMoreHref: 'https://help.safe.global' },
      }}
    />
  ),
}

export const Empty: Story = {
  render: () => <SpaceAssetsEmpty />,
}

export const NoMatches: Story = {
  render: () => <SpaceAssetsNoMatches onClear={fn()} />,
}

export const LoadError: Story = {
  render: () => <SpaceAssetsLoadError onRetry={fn()} />,
}
