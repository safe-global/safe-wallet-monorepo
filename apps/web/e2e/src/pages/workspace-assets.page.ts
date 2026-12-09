/**
 * Workspace Assets Page Object — the Tokens and Positions tabs, the Safe account and Network filters, and the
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
  readonly filterChips: Locator
  readonly manageTokensButton: Locator
  readonly manageTokensMenu: Locator

  constructor(private readonly page: Page) {
    this.table = page.getByRole('table', { name: 'Assets' })
    this.rows = this.table.getByTestId('space-assets-row')
    this.holders = this.table.getByTestId('space-assets-holder')
    this.filterChips = page.getByText(/^(Safe|Network):/).locator('..')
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

  /** Opens the row of the asset on the Safes holding it */
  async showHolders(symbol: string): Promise<void> {
    await this.row(symbol).getByRole('button', { expanded: false }).click()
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
