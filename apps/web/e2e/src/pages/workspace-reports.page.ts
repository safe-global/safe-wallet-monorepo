/**
 * Workspace Reports Page Object — the reports table with a row per period, the balance statement of a period with
 * its CSV download, and the Workspace currency in the general settings.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Download, type Locator, type Page } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class WorkspaceReportsPage {
  readonly table: Locator
  readonly statement: Locator

  constructor(private readonly page: Page) {
    this.table = page.getByRole('table')
    this.statement = page.getByRole('dialog', { name: 'Balance statement' })
  }

  async goto(workspaceId: string): Promise<void> {
    await this.page.goto(`${ROUTES.spacesReports}?spaceId=${workspaceId}`)
  }

  /** The table row of a period, by its label, such as `Now` */
  row(label: string): Locator {
    return this.table.getByRole('row').filter({ has: this.page.getByText(label, { exact: true }) })
  }

  /** Opens the balance statement of a period */
  async openStatement(label: string): Promise<void> {
    await this.page.getByRole('button', { name: `Export CSV, ${label}` }).click()
  }

  /** Downloads the open statement as CSV */
  async downloadStatement(): Promise<Download> {
    const download = this.page.waitForEvent('download')
    await this.statement.getByRole('button', { name: 'Download CSV' }).click()
    return await download
  }

  /** Sets the Workspace currency in the general settings and confirms the change */
  async changeCurrency(workspaceId: string, optionLabel: string): Promise<void> {
    await this.page.goto(`${ROUTES.spacesSettingsGeneral}?spaceId=${workspaceId}`)
    const currencySection = this.page.getByRole('region', { name: 'Currency' })
    await currencySection.getByLabel('Workspace currency').click()
    await this.page.getByRole('option', { name: optionLabel }).click()
    await currencySection.getByRole('button', { name: 'Save', exact: true }).click()
    await this.page.getByRole('button', { name: 'Change currency' }).click()
  }
}
