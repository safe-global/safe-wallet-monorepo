import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse } from 'msw'
import type { SpaceReport, SpaceReportAsset } from '@safe-global/store/gateway/spaceReports'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { createMockSpace, spaceWithSafesHandler } from '@/stories/mocks/handlers'
import SpaceAssetsPage from './Page'

const SPACE_ID = '1'
const FETCHED_AT = '2026-12-01T09:29:52.000Z'

const asset = (overrides: Partial<SpaceReportAsset> & Pick<SpaceReportAsset, 'symbol' | 'name'>): SpaceReportAsset => ({
  kind: 'token',
  protocol: null,
  positionType: null,
  tokenAddress: null,
  decimals: 18,
  logoUri: null,
  balance: '0',
  price: null,
  value: null,
  ...overrides,
})

/** Acme Treasury: 6,546,725 USD over three Safe accounts, and one that could not be read */
const ACME_REPORT: SpaceReport = {
  currency: 'USD',
  generatedAt: '2026-12-01T09:30:00.000Z',
  total: '6546725',
  safes: [
    {
      chainId: '1',
      address: '0xc01dc01DC01dc01dC01dC01DC01DC01dc01DC01d',
      name: 'Cold reserve',
      status: 'ok',
      fetchedAt: FETCHED_AT,
      total: '3920000',
      assets: [
        asset({
          symbol: 'WBTC',
          name: 'Wrapped BTC',
          tokenAddress: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599',
          decimals: 8,
          balance: '4000000000',
          price: '98000',
          value: '3920000',
        }),
      ],
    },
    {
      chainId: '1',
      address: '0x7ea57ea57eA57Ea57ea57eA57Ea57Ea57eA57eA5',
      name: 'Treasury main',
      status: 'ok',
      fetchedAt: FETCHED_AT,
      total: '2583600',
      assets: [
        asset({ symbol: 'ETH', name: 'Ether', balance: '400000000000000000000', price: '3450', value: '1380000' }),
        asset({
          kind: 'position',
          protocol: 'Aave V3',
          positionType: 'deposit',
          symbol: 'USDC',
          name: 'USD Coin',
          tokenAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
          decimals: 6,
          balance: '1203600000000',
          price: '1',
          value: '1203600',
        }),
      ],
    },
    {
      chainId: '8453',
      address: '0x0505050505050505050505050505050505050505',
      name: 'Ops',
      status: 'ok',
      fetchedAt: FETCHED_AT,
      total: '43125',
      assets: [asset({ symbol: 'ETH', name: 'Ether', balance: '12500000000000000000', price: '3450', value: '43125' })],
    },
    {
      chainId: '137',
      address: '0x9a119a119a119A119A119A119a119A119A119a11',
      name: 'Payroll',
      status: 'unavailable',
      fetchedAt: null,
      total: null,
      assets: [],
    },
  ],
}

const acmeSpaceHandler = http.get(new RegExp(`/v1/spaces/${SPACE_ID}$`), () =>
  HttpResponse.json({ ...createMockSpace(SPACE_ID), name: 'Acme Treasury' }),
)
const reportHandler = http.get(/\/v1\/spaces\/[^/]+\/reports\/now$/, () => HttpResponse.json(ACME_REPORT))
const failingReportHandler = http.get(/\/v1\/spaces\/[^/]+\/reports\/now$/, () =>
  HttpResponse.json({ message: 'Unavailable' }, { status: 503 }),
)

const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  authenticated: true,
  pathname: '/spaces/assets',
  query: { spaceId: SPACE_ID },
  layout: 'paper',
  shadcn: true,
})

const meta = {
  title: 'Features/Spaces/Assets/SpaceAssetsPage',
  component: SpaceAssetsPage,
  args: { spaceId: SPACE_ID },
  parameters: {
    ...setup.parameters,
    msw: { handlers: [spaceWithSafesHandler, reportHandler, acmeSpaceHandler, ...setup.handlers] },
  },
  decorators: [setup.decorator],
} satisfies Meta<typeof SpaceAssetsPage>

export default meta
type Story = StoryObj<typeof meta>

/** Two Space Safes on Ethereum, each answered with the scenario's portfolio */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const { within } = await import('storybook/test')
    await within(canvasElement).findAllByTestId('space-assets-protocol', {}, { timeout: 10_000 })
  },
}

/**
 * Export CSV downloads safe-balances_acme-treasury_2026-12-01.csv from the mocked report: four Safe accounts on three
 * networks in USD, 6,546,725 in total, Payroll unavailable. The table above keeps the scenario's own portfolio.
 */
export const ExportCsv: Story = {
  tags: ['skip-visual-test'],
}

/** The report request fails, so the button says the export failed */
export const ExportFailed: Story = {
  parameters: {
    msw: { handlers: [spaceWithSafesHandler, failingReportHandler, acmeSpaceHandler, ...setup.handlers] },
  },
  play: async ({ canvasElement }) => {
    const { userEvent, within } = await import('storybook/test')
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: /Export CSV/ }, { timeout: 10_000 }))
    await canvas.findByText("Couldn't export. Try again.", {}, { timeout: 10_000 })
  },
}

/** A Space without Safe accounts */
export const Empty: Story = {
  parameters: { msw: { handlers: setup.handlers } },
}
