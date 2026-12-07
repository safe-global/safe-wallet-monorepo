/**
 * Workspace Assets Page Object — the totals, the Assets and Positions tabs, the search and the Safe account and
 * Network filters, and the table that lists each asset of the Workspace's Safes once, summed across Safes and
 * networks, with the Safes holding it in a tooltip.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Page, type Locator } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class WorkspaceAssetsPage {
  readonly table: Locator
  readonly rows: Locator
  readonly owners: Locator
  readonly totals: Locator
  readonly searchInput: Locator
  readonly filterChips: Locator

  constructor(private readonly page: Page) {
    this.table = page.getByRole('table', { name: 'Assets' })
    this.rows = this.table.getByTestId('space-assets-row')
    this.owners = page.getByTestId('signer-row')
    this.totals = page.getByTestId('space-assets-totals')
    this.searchInput = page.getByRole('searchbox', { name: 'Search assets' })
    this.filterChips = page.getByText(/^(Safe|Network):/).locator('..')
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

  async search(text: string): Promise<void> {
    await this.searchInput.fill(text)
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
