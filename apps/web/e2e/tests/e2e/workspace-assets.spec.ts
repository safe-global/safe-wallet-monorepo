import type { Page } from '@playwright/test'
import { parseUnits } from 'ethers'
import { test, expect, type Journey } from '../../src/fixtures/journey.fixture'
import { WorkspaceAssetsPage } from '../../src/pages/workspace-assets.page'
import { seedZerionPortfolio } from '../../src/seed/portfolio'
import { SAFE_FUNDING_ETH, seedSafe, type SeededSafe } from '../../src/seed/safe'
import { ETHEREUM_USDC, SEPOLIA_USDC, seedTokenBalance, waitForNativeBalance } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const TREASURY = 'Treasury'
const OPERATIONS = 'Operations'
const RESERVE = 'Reserve'
const TREASURY_USDC = '250'
const RESERVE_ETH = '1'
const ETH_PRICE = 2000
const RESERVE_USDC = '500'
const RESERVE_AAVE_DEPOSIT = '100'
const AAVE_USDC = {
  address: '0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c',
  symbol: 'aEthUSDC',
  name: 'Aave Ethereum USDC',
  decimals: 6,
}

async function seedSepoliaWorkspace(
  journey: Journey,
  page: Page,
): Promise<{ workspaceId: string; operations: SeededSafe }> {
  const treasury = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
  const operations = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
  await waitForNativeBalance(treasury)
  await waitForNativeBalance(operations)
  await seedTokenBalance(treasury, { token: SEPOLIA_USDC, amount: parseUnits(TREASURY_USDC, SEPOLIA_USDC.decimals) })
  const { id } = await seedBusinessWorkspace(page, { [TREASURY]: treasury, [OPERATIONS]: operations })
  return { workspaceId: id, operations }
}

async function seedEthereumSafe(journey: Journey): Promise<SeededSafe> {
  const reserve = await seedSafe(journey, { owners: ['alice'], threshold: 1, network: 'ethereum' })
  await seedZerionPortfolio(reserve, [
    {
      chainId: '1',
      type: 'wallet',
      token: { address: null, symbol: 'ETH', name: 'Ether', decimals: 18 },
      quantity: RESERVE_ETH,
      value: Number(RESERVE_ETH) * ETH_PRICE,
      price: ETH_PRICE,
    },
    {
      chainId: '1',
      type: 'wallet',
      token: { ...ETHEREUM_USDC, name: 'USD Coin' },
      quantity: RESERVE_USDC,
      value: Number(RESERVE_USDC),
      price: 1,
    },
    {
      chainId: '1',
      type: 'deposit',
      token: AAVE_USDC,
      quantity: RESERVE_AAVE_DEPOSIT,
      value: Number(RESERVE_AAVE_DEPOSIT),
      price: 1,
      app: { name: 'Aave V3', url: 'https://app.aave.com' },
    },
  ])
  return reserve
}

test.describe('Workspace assets', { tag: '@e2e' }, () => {
  test('should show each token once, summed across the Workspace Safes, and open it on the Safes holding it', async ({
    safePage,
    journey,
  }) => {
    const { workspaceId, operations } = await seedSepoliaWorkspace(journey, safePage)

    const assets = new WorkspaceAssetsPage(safePage)
    await assets.goto(workspaceId)

    await expect(assets.row('ETH')).toContainText(`${2 * Number(SAFE_FUNDING_ETH)} ETH`)
    await expect(assets.row(SEPOLIA_USDC.symbol)).toHaveCount(0)

    await assets.setHideSmallBalances(false)

    await expect(assets.rows).toHaveCount(2)
    await expect(assets.row('ETH')).toHaveCount(1)
    await expect(assets.row('ETH')).toContainText(`${2 * Number(SAFE_FUNDING_ETH)} ETH`)
    await expect(assets.row('ETH')).toContainText('Sepolia')
    await expect(assets.row(SEPOLIA_USDC.symbol)).toContainText(`${TREASURY_USDC} ${SEPOLIA_USDC.symbol}`)

    await assets.showHolders('ETH')

    await expect(assets.holders).toHaveCount(2)
    await expect(assets.holders.filter({ hasText: TREASURY })).toContainText(`${SAFE_FUNDING_ETH} ETH`)
    await expect(assets.holders.filter({ hasText: OPERATIONS })).toContainText(`${SAFE_FUNDING_ETH} ETH`)

    await assets.search(OPERATIONS)

    await expect(assets.rows).toHaveCount(1)
    await expect(assets.rowToggle('ETH')).toHaveAttribute('aria-expanded', 'true')
    await expect(assets.holders).toHaveCount(1)
    await expect(assets.holders).toContainText(OPERATIONS)
    await expect(assets.holders).toContainText(`${SAFE_FUNDING_ETH} ETH`)

    await assets.search(operations.address)

    await expect(assets.rows).toHaveCount(1)
    await expect(assets.rowToggle('ETH')).toHaveAttribute('aria-expanded', 'true')
    await expect(assets.holders).toHaveCount(1)
    await expect(assets.holders).toContainText(OPERATIONS)
  })
})

test.describe('Workspace assets across networks', { tag: '@e2e' }, () => {
  test.slow()

  test('should show the Sepolia tokens from the Transaction Service and the Ethereum portfolio with its Aave position', async ({
    safePage,
    journey,
  }) => {
    const [treasury, reserve] = await Promise.all([
      seedSafe(journey, { owners: ['alice'], threshold: 1 }),
      seedEthereumSafe(journey),
    ])
    await waitForNativeBalance(treasury)
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [TREASURY]: treasury, [RESERVE]: reserve })

    const assets = new WorkspaceAssetsPage(safePage)
    await assets.goto(workspaceId)

    await expect(assets.row('ETH').filter({ hasText: 'Sepolia' })).toContainText(`${SAFE_FUNDING_ETH} ETH`)
    await expect(assets.row('ETH').filter({ hasText: 'Ethereum' })).toContainText(`${RESERVE_ETH} ETH`)
    await expect(assets.row(ETHEREUM_USDC.symbol)).toContainText(`${RESERVE_USDC} ${ETHEREUM_USDC.symbol}`)

    await assets.openTab('Positions')

    await expect(assets.rows).toHaveCount(1)
    await expect(assets.rows.first()).toContainText(`${AAVE_USDC.symbol} · Aave V3 · Deposited`)
    await expect(assets.rows.first()).toContainText(`${RESERVE_AAVE_DEPOSIT} ${AAVE_USDC.symbol}`)
  })
})
