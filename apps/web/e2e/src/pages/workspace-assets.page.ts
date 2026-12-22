/**
 * Workspace Assets Page Object — the Tokens and Positions tabs and the table that lists each asset of the
 * Workspace's Safes once, summed across Safes and networks.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Page, type Locator } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class WorkspaceAssetsPage {
  readonly table: Locator
  readonly rows: Locator

  constructor(private readonly page: Page) {
    this.table = page.getByRole('table', { name: 'Assets' })
    this.rows = this.table.getByTestId('space-assets-row')
  }

  async goto(workspaceId: string): Promise<void> {
    await this.page.goto(`${ROUTES.spacesAssets}?spaceId=${workspaceId}`)
  }

  /** The rows of the assets whose symbol is `symbol`, which starts the line under the name */
  row(symbol: string): Locator {
    const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return this.rows.filter({ has: this.page.getByText(new RegExp(`^${escaped} · `)) })
  }

  async openTab(name: 'Tokens' | 'Positions'): Promise<void> {
    await this.page.getByRole('tab', { name, exact: true }).click()
  }
}
