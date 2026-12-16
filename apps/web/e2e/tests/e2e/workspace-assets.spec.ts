import { test, expect, type Journey } from '../../src/fixtures/journey.fixture'
import { WorkspaceAssetsPage } from '../../src/pages/workspace-assets.page'
import { seedZerionPortfolio } from '../../src/seed/portfolio'
import { SAFE_FUNDING_ETH, seedSafe, type SeededSafe } from '../../src/seed/safe'
import { ETHEREUM_USDC, waitForNativeBalance } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const TREASURY = 'Treasury'
const OPERATIONS = 'Operations'
const RESERVE = 'Reserve'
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

// One after the other: both deploy from the same owner on the same fork, so in parallel their nonces collide
async function seedSepoliaSafes(journey: Journey): Promise<[SeededSafe, SeededSafe]> {
  const treasury = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
  const operations = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
  await Promise.all([waitForNativeBalance(treasury), waitForNativeBalance(operations)])
  return [treasury, operations]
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

test.describe('Workspace assets across networks', { tag: '@e2e' }, () => {
  test.slow()

  test('should sum the Sepolia ETH of two Safes from the Transaction Service and show the Ethereum portfolio with its Aave position', async ({
    safePage,
    journey,
  }) => {
    const assets = new WorkspaceAssetsPage(safePage)

    await test.step('seed two Sepolia Safes and an Ethereum Safe in a Business Workspace', async () => {
      const [[treasury, operations], reserve] = await Promise.all([
        seedSepoliaSafes(journey),
        seedEthereumSafe(journey),
      ])
      const { id } = await seedBusinessWorkspace(safePage, {
        [TREASURY]: treasury,
        [OPERATIONS]: operations,
        [RESERVE]: reserve,
      })
      await assets.goto(id)
    })

    await test.step('one Sepolia ETH row sums both Sepolia Safes', async () => {
      const sepoliaEth = assets.row('ETH').filter({ hasText: 'Sepolia' })
      await expect(sepoliaEth).toHaveCount(1)
      await expect(sepoliaEth).toContainText(`${2 * Number(SAFE_FUNDING_ETH)} ETH`)
    })

    await test.step('the Ethereum ETH and USDC rows come from the portfolio', async () => {
      await expect(assets.row('ETH').filter({ hasText: 'Ethereum' })).toContainText(`${RESERVE_ETH} ETH`)
      await expect(assets.row(ETHEREUM_USDC.symbol)).toContainText(`${RESERVE_USDC} ${ETHEREUM_USDC.symbol}`)
    })

    await test.step('the Positions tab shows the Aave V3 deposit', async () => {
      await assets.openTab('Positions')

      await expect(assets.rows).toHaveCount(1)
      await expect(assets.rows.first()).toContainText(`${AAVE_USDC.symbol} · Aave V3 · Deposited`)
      await expect(assets.rows.first()).toContainText(`${RESERVE_AAVE_DEPOSIT} ${AAVE_USDC.symbol}`)
    })
  })
})
