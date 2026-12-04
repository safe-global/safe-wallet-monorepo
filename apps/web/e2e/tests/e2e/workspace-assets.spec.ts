import { parseUnits } from 'ethers'
import { test, expect } from '../../src/fixtures/journey.fixture'
import { WorkspaceAssetsPage } from '../../src/pages/workspace-assets.page'
import { seedSafe } from '../../src/seed/safe'
import { SEPOLIA_USDC, seedTokenBalance, waitForNativeBalance } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const TREASURY = 'Treasury'
const OPERATIONS = 'Operations'

test.describe('Workspace assets', { tag: '@e2e' }, () => {
  test('should show each token once, summed across the Workspace Safes, and the Safes holding it on hover', async ({
    safePage,
    journey,
  }) => {
    const treasury = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
    const operations = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
    await waitForNativeBalance(treasury)
    await waitForNativeBalance(operations)
    await seedTokenBalance(treasury, { token: SEPOLIA_USDC, amount: parseUnits('250', SEPOLIA_USDC.decimals) })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, {
      [TREASURY]: treasury,
      [OPERATIONS]: operations,
    })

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
})
