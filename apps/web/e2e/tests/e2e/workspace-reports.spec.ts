/**
 * The Reports page reads the live balances of the Workspace's mainnet Safes from the gateway, which fetches them from
 * the local Zerion in the Workspace currency. The local Zerion ignores the currency, so a value keeps its number
 * when the currency changes.
 */
import { readFile } from 'node:fs/promises'
import { test, expect, type Journey } from '../../src/fixtures/journey.fixture'
import { gatewayRequest, type EmailSession } from '../../src/fixtures/email-session'
import { WorkspaceReportsPage } from '../../src/pages/workspace-reports.page'
import { seedZerionPortfolio } from '../../src/seed/portfolio'
import { seedSafe } from '../../src/seed/safe'
import { ETHEREUM_USDC } from '../../src/seed/tokens'
import { seedBusinessWorkspace, type BusinessWorkspace } from '../../src/seed/workspace'
import type { Page } from '@playwright/test'

const RESERVE = 'Reserve'
const RESERVE_ETH = '1'
const ETH_PRICE = 2000
const RESERVE_USDC = '500'
const TOTAL = Number(RESERVE_ETH) * ETH_PRICE + Number(RESERVE_USDC)
const TOTAL_TEXT = TOTAL.toLocaleString('en-US', { minimumFractionDigits: 2 })
const NOW = 'Now'

/** A Business Workspace with one Ethereum Safe that Zerion lists with ETH and USDC */
async function seedReportsWorkspace(journey: Journey, page: Page): Promise<BusinessWorkspace> {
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
  ])
  return await seedBusinessWorkspace(page, { [RESERVE]: reserve })
}

/** The Workspace currency as the gateway stores it */
async function storedCurrency(session: EmailSession, workspaceId: string): Promise<string> {
  const settings = (await gatewayRequest(session, 'GET', `/v1/spaces/${workspaceId}/settings`)) as { currency: string }
  return settings.currency
}

/** The rows of a CSV whose cells are all quoted and hold no quotes, as objects keyed by the header */
function parseCsv(csv: string): Record<string, string>[] {
  const [header, ...lines] = csv
    .trim()
    .split('\n')
    .map((line) => line.slice(1, -1).split('","'))
  return lines.map((cells) => Object.fromEntries(header.map((column, index) => [column, cells[index]])))
}

test.describe('Workspace reports', { tag: '@e2e' }, () => {
  test('should show the live total of the Workspace Safes and download its statement as CSV', async ({
    safePage,
    journey,
  }) => {
    const { id: workspaceId } = await seedReportsWorkspace(journey, safePage)

    const reports = new WorkspaceReportsPage(safePage)
    await reports.goto(workspaceId)
    await expect(reports.row(NOW)).toContainText(TOTAL_TEXT)
    await expect(reports.row(NOW)).toContainText('USD')
    await reports.openStatement(NOW)

    await expect(reports.statement).toContainText(RESERVE)
    await expect(reports.statement).toContainText(TOTAL_TEXT)
    const download = await reports.downloadStatement()

    expect(download.suggestedFilename()).toMatch(/^safe-balances_business-workspace_\d{4}-\d{2}-\d{2}\.csv$/)
    const rows = parseCsv(await readFile(await download.path(), 'utf8'))
    expect(rows.map((row) => row.asset_symbol).sort()).toEqual(['ETH', ETHEREUM_USDC.symbol].sort())
    expect(new Set(rows.map((row) => row.safe_name))).toEqual(new Set([RESERVE]))
    expect(new Set(rows.map((row) => row.currency))).toEqual(new Set(['USD']))
    expect(rows.reduce((sum, row) => sum + Number(row.value), 0)).toBe(TOTAL)
  })

  test('should show the live total in the new currency when an admin changes the Workspace currency', async ({
    safePage,
    journey,
  }) => {
    const { id: workspaceId, session } = await seedReportsWorkspace(journey, safePage)

    const reports = new WorkspaceReportsPage(safePage)
    await reports.changeCurrency(workspaceId, 'EUR · Euro')
    await expect.poll(() => storedCurrency(session, workspaceId)).toBe('EUR')
    await reports.goto(workspaceId)

    await expect(reports.row(NOW)).toContainText('EUR')
    await expect(reports.row(NOW)).toContainText(TOTAL_TEXT)
  })
})
