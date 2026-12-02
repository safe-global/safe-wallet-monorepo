/**
 * Workspace Assets Page Object — the totals, and the table that lists each asset of the Workspace's Safes once, summed
 * across Safes and networks, with the Safes holding it in a tooltip.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Page, type Locator } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class WorkspaceAssetsPage {
  readonly table: Locator
  readonly rows: Locator
  readonly owners: Locator

  constructor(private readonly page: Page) {
    this.table = page.getByRole('table', { name: 'Assets' })
    this.rows = this.table.getByTestId('space-assets-row')
    this.owners = page.getByTestId('signer-row')
  }

  async goto(workspaceId: string): Promise<void> {
    await this.page.goto(`${ROUTES.spacesAssets}?spaceId=${workspaceId}`)
  }

  /** The row of the asset whose symbol is `symbol`, shown under its name */
  row(symbol: string): Locator {
    return this.rows.filter({ has: this.page.getByText(symbol, { exact: true }) })
  }

  /** Opens the tooltip that lists the Safes holding the asset */
  async showOwners(symbol: string): Promise<void> {
    await this.row(symbol)
      .getByRole('button', { name: /held by/ })
      .hover()
  }
}
