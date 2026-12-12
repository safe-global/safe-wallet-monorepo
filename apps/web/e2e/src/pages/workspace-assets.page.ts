/**
 * Workspace Assets Page Object — the Tokens and Positions tabs, the search, Manage tokens, and the
 * table that lists each asset of the Workspace's Safes once, summed across Safes and networks, each row opening
 * on the Safes holding it.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Page, type Locator } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class WorkspaceAssetsPage {
  readonly table: Locator
  readonly rows: Locator
  readonly holders: Locator
  readonly searchBox: Locator
  readonly manageTokensButton: Locator
  readonly manageTokensMenu: Locator

  constructor(private readonly page: Page) {
    this.table = page.getByRole('table', { name: 'Assets' })
    this.rows = this.table.getByTestId('space-assets-row')
    this.holders = this.table.getByTestId('space-assets-holder')
    this.searchBox = page.getByRole('searchbox', { name: 'Search assets' })
    this.manageTokensButton = page.getByRole('button', { name: 'Manage tokens' })
    this.manageTokensMenu = page.getByRole('menu')
  }

  async goto(workspaceId: string): Promise<void> {
    await this.page.goto(`${ROUTES.spacesAssets}?spaceId=${workspaceId}`)
  }

  /** The rows of the assets whose symbol is `symbol`, which starts the line under the name */
  row(symbol: string): Locator {
    const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return this.rows.filter({ has: this.page.getByText(new RegExp(`^${escaped} · `)) })
  }

  /** The button that opens or closes the row of the asset on the Safes holding it */
  rowToggle(symbol: string): Locator {
    return this.row(symbol).locator('button[aria-expanded]')
  }

  /** Opens the row of the asset on the Safes holding it */
  async showHolders(symbol: string): Promise<void> {
    await this.row(symbol).getByRole('button', { expanded: false }).click()
  }

  /** Replaces the search with `text` */
  async search(text: string): Promise<void> {
    await this.searchBox.fill(text)
  }

  async openTab(name: 'Tokens' | 'Positions'): Promise<void> {
    await this.page.getByRole('tab', { name, exact: true }).click()
  }

  /** Opens Manage tokens once rows have loaded, flips "Hide small balances" only if it differs from `on`, closes the menu */
  async setHideSmallBalances(on: boolean): Promise<void> {
    await this.rows.first().waitFor()
    await this.manageTokensButton.click()
    await this.manageTokensMenu.waitFor({ state: 'visible' })
    const hideSmallBalances = this.manageTokensMenu.getByRole('menuitemcheckbox', {
      name: 'Hide small balances',
      exact: true,
    })
    if ((await hideSmallBalances.getAttribute('aria-checked')) !== String(on)) {
      await hideSmallBalances.click()
    }
    await this.manageTokensButton.click()
    await this.manageTokensMenu.waitFor({ state: 'hidden' })
  }
}
