/**
 * Workspace Assets Page Object — the Assets and Positions tabs, the Safe account and Network filters, and the
 * table that lists each asset of the Workspace's Safes once, summed across Safes and networks, with the Safes
 * holding it in a tooltip.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Page, type Locator } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class WorkspaceAssetsPage {
  readonly table: Locator
  readonly rows: Locator
  readonly owners: Locator
  readonly filterChips: Locator
  readonly manageTokensButton: Locator
  readonly manageTokensMenu: Locator

  constructor(private readonly page: Page) {
    this.table = page.getByRole('table', { name: 'Assets' })
    this.rows = this.table.getByTestId('space-assets-row')
    this.owners = page.getByTestId('signer-row')
    this.filterChips = page.getByText(/^(Safe|Network):/).locator('..')
    this.manageTokensButton = page.getByRole('button', { name: 'Manage tokens' })
    this.manageTokensMenu = page.getByRole('menu')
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

  async openTab(name: 'Assets' | 'Positions'): Promise<void> {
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

  /** Keeps only the Safe named `safeName`, from Filter > Safe account */
  async filterBySafe(safeName: string): Promise<void> {
    await this.chooseFilter('Safe account', safeName)
  }

  /** Keeps only the network named `networkName`, from Filter > Network */
  async filterByNetwork(networkName: string): Promise<void> {
    await this.chooseFilter('Network', networkName)
  }

  private async chooseFilter(menu: string, option: string): Promise<void> {
    await this.page.getByRole('button', { name: 'Filter', exact: true }).click()
    await this.page.getByRole('menuitem', { name: menu }).click()
    await this.page.getByRole('menuitemcheckbox', { name: new RegExp(`^${option}`) }).click()
    await this.page.keyboard.press('Escape')
  }
}
