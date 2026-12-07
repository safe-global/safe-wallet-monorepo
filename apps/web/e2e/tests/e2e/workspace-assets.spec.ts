import type { Page } from '@playwright/test'
import { parseUnits } from 'ethers'
import { test, expect, type Journey } from '../../src/fixtures/journey.fixture'
import { WorkspaceAssetsPage } from '../../src/pages/workspace-assets.page'
import { seedZerionPortfolio } from '../../src/seed/portfolio'
import { seedSafe, type SeededSafe } from '../../src/seed/safe'
import { SEPOLIA_USDC, seedTokenBalance, waitForNativeBalance } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const TREASURY = 'Treasury'
const OPERATIONS = 'Operations'
const RESERVE = 'Reserve'
const ETHEREUM_USDC = {
  address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
  symbol: 'USDC',
  name: 'USD Coin',
  decimals: 6,
}
const AAVE_USDC = {
  address: '0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c',
  symbol: 'aEthUSDC',
  name: 'Aave Ethereum USDC',
  decimals: 6,
}

/** Treasury with 1 ETH and 250 USDC, and Operations with 1 ETH, both on Sepolia, in one Workspace */
async function seedSepoliaWorkspace(journey: Journey, page: Page): Promise<string> {
  const treasury = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
  const operations = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
  await waitForNativeBalance(treasury)
  await waitForNativeBalance(operations)
  await seedTokenBalance(treasury, { token: SEPOLIA_USDC, amount: parseUnits('250', SEPOLIA_USDC.decimals) })
  const { id } = await seedBusinessWorkspace(page, { [TREASURY]: treasury, [OPERATIONS]: operations })
  return id
}

/** Reserve on Ethereum, whose 1 ETH, 500 USDC and Aave deposit of 100 aEthUSDC come from the local Zerion */
async function seedEthereumSafe(journey: Journey): Promise<SeededSafe> {
  const reserve = await seedSafe(journey, { owners: ['alice'], threshold: 1, network: 'ethereum' })
  await seedZerionPortfolio(reserve, [
    {
      chainId: '1',
      type: 'wallet',
      token: { address: null, symbol: 'ETH', name: 'Ether', decimals: 18 },
      quantity: '1',
      value: 2000,
      price: 2000,
    },
    { chainId: '1', type: 'wallet', token: ETHEREUM_USDC, quantity: '500', value: 500, price: 1 },
    {
      chainId: '1',
      type: 'deposit',
      token: AAVE_USDC,
      quantity: '100',
      value: 100,
      price: 1,
      app: { name: 'Aave V3', url: 'https://app.aave.com' },
    },
  ])
  return reserve
}

test.describe('Workspace assets', { tag: '@e2e' }, () => {
  test('should show each token once, summed across the Workspace Safes, and the Safes holding it on hover', async ({
    safePage,
    journey,
  }) => {
    const workspaceId = await seedSepoliaWorkspace(journey, safePage)

    const assets = new WorkspaceAssetsPage(safePage)
    await assets.goto(workspaceId)

    await expect(assets.rows).toHaveCount(2)
    await expect(assets.row('ETH')).toHaveCount(1)
    await expect(assets.row('ETH')).toContainText('2 ETH')
    await expect(assets.row('ETH')).toContainText('Sepolia')
    await expect(assets.row(SEPOLIA_USDC.symbol)).toContainText(`250 ${SEPOLIA_USDC.symbol}`)

    await assets.showOwners('ETH')

    await expect(safePage.getByText('Held by 2 Safe accounts')).toBeVisible()
    await expect(assets.owners).toHaveCount(2)
    await expect(assets.owners.filter({ hasText: TREASURY })).toContainText('1 ETH')
    await expect(assets.owners.filter({ hasText: OPERATIONS })).toContainText('1 ETH')
  })

  test('should keep only the assets of the Safe chosen in Filter, and name the Safe in its chip', async ({
    safePage,
    journey,
  }) => {
    const workspaceId = await seedSepoliaWorkspace(journey, safePage)

    const assets = new WorkspaceAssetsPage(safePage)
    await assets.goto(workspaceId)
    await expect(assets.rows).toHaveCount(2)
    await assets.filterBySafe(OPERATIONS)

    await expect(assets.filterChips).toContainText(OPERATIONS)
    await expect(assets.rows).toHaveCount(1)
    await expect(assets.row('ETH')).toContainText('1 ETH')
    await expect(assets.row(SEPOLIA_USDC.symbol)).toHaveCount(0)
  })

  test('should keep only the assets that match the search', async ({ safePage, journey }) => {
    const workspaceId = await seedSepoliaWorkspace(journey, safePage)

    const assets = new WorkspaceAssetsPage(safePage)
    await assets.goto(workspaceId)
    await expect(assets.rows).toHaveCount(2)
    await assets.search(SEPOLIA_USDC.symbol)

    await expect(assets.rows).toHaveCount(1)
    await expect(assets.row(SEPOLIA_USDC.symbol)).toContainText(`250 ${SEPOLIA_USDC.symbol}`)
  })
})

test.describe('Workspace assets across networks', { tag: '@e2e' }, () => {
  test.slow()

  /** Treasury on Sepolia, with 1 ETH, and Reserve on Ethereum, whose portfolio comes from the local Zerion */
  async function seedNetworksWorkspace(journey: Journey, page: Page): Promise<string> {
    const [treasury, reserve] = await Promise.all([
      seedSafe(journey, { owners: ['alice'], threshold: 1 }),
      seedEthereumSafe(journey),
    ])
    await waitForNativeBalance(treasury)
    const { id } = await seedBusinessWorkspace(page, { [TREASURY]: treasury, [RESERVE]: reserve })
    return id
  }

  test('should sum a token held on Sepolia and on Ethereum into one row, with both networks', async ({
    safePage,
    journey,
  }) => {
    const workspaceId = await seedNetworksWorkspace(journey, safePage)

    const assets = new WorkspaceAssetsPage(safePage)
    await assets.goto(workspaceId)

    await expect(assets.rows).toHaveCount(2)
    await expect(assets.row('ETH')).toContainText('2 ETH')
    await expect(assets.row('ETH')).toContainText('2 networks')
    await expect(assets.row(ETHEREUM_USDC.symbol)).toContainText(`500 ${ETHEREUM_USDC.symbol}`)
    await expect(assets.row(ETHEREUM_USDC.symbol)).toContainText('Ethereum')
  })

  test('should list the positions of the Workspace Safes in the Positions tab, with their weight', async ({
    safePage,
    journey,
  }) => {
    const workspaceId = await seedNetworksWorkspace(journey, safePage)

    const assets = new WorkspaceAssetsPage(safePage)
    await assets.goto(workspaceId)
    await expect(assets.rows).toHaveCount(2)
    await assets.openTab('Positions')

    await expect(assets.rows).toHaveCount(1)
    await expect(assets.rows.first()).toContainText(AAVE_USDC.name)
    await expect(assets.rows.first()).toContainText(`${AAVE_USDC.symbol} · Aave V3 · Deposited`)
    await expect(assets.rows.first()).toContainText(`100 ${AAVE_USDC.symbol}`)
    await expect(assets.rows.first()).toContainText('100.00%')
  })

  test('should keep only the assets of the network chosen in Filter', async ({ safePage, journey }) => {
    const workspaceId = await seedNetworksWorkspace(journey, safePage)

    const assets = new WorkspaceAssetsPage(safePage)
    await assets.goto(workspaceId)
    await expect(assets.row('ETH')).toContainText('2 ETH')
    await assets.filterByNetwork('Ethereum')

    await expect(assets.filterChips).toContainText('Ethereum')
    await expect(assets.row('ETH')).toContainText('1 ETH')
    await expect(assets.row('ETH')).toContainText('Ethereum')
    await expect(assets.rows).toHaveCount(2)
  })
})
