/**
 * Workspace Queue Drawer Page Object — the drawer that opens beside the Workspace pending queue when a row is
 * clicked: its header with the Previous, Next and Close buttons and the position in the queue, the Summary and
 * Transaction data sections, and the footer with the signatures and the primary action.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Page, type Locator } from '@playwright/test'

export class WorkspaceQueueDrawerPage {
  /** The open drawer, a dialog named after the transaction's nonce, e.g. "Transaction #0" */
  readonly drawer: Locator
  readonly previousButton: Locator
  readonly nextButton: Locator
  readonly closeButton: Locator
  /** The position of the shown transaction among the rows of the table, e.g. "1 of 2" */
  readonly position: Locator
  readonly summary: Locator
  readonly transactionData: Locator
  /** The footer's Signatures section, with the count of signatures over the threshold, e.g. "1/2" */
  readonly signatures: Locator
  readonly signButton: Locator

  constructor(private readonly page: Page) {
    this.drawer = page.getByRole('dialog', { name: /^Transaction #\d+$/ })
    const actions = this.drawer.getByRole('group', { name: 'Drawer actions' })
    this.previousButton = actions.getByRole('button', { name: 'Previous', exact: true })
    this.nextButton = actions.getByRole('button', { name: 'Next', exact: true })
    this.closeButton = actions.getByRole('button', { name: 'Close', exact: true })
    this.position = this.drawer.getByText(/^\d+ of \d+$/)
    this.summary = this.section('Summary')
    this.transactionData = this.section('Transaction data')
    this.signatures = this.drawer.getByRole('region', { name: 'Signatures' })
    this.signButton = this.drawer.getByRole('button', { name: 'Sign', exact: true })
  }

  /** Open the drawer of the transaction in `row`, with a click on the row itself rather than on a control in it */
  async openFrom(row: Locator): Promise<void> {
    await row.click({ position: { x: 4, y: 4 } })
  }

  /** The row of the Summary labelled `label`, e.g. "To", "Amount" or "Nonce", with its value */
  summaryRow(label: string): Locator {
    return this.summary.getByText(label, { exact: true }).locator('xpath=..')
  }

  /** A tab of the Transaction data section: "Data", "Hashes" or "JSON" */
  dataTab(name: string): Locator {
    return this.transactionData.getByRole('tab', { name, exact: true })
  }

  /** Open the Transaction data section, which starts closed */
  async openTransactionData(): Promise<void> {
    await this.sectionToggle('Transaction data').click()
  }

  /** In the Hashes tab, copy the hash labelled `label`, e.g. "safeTxHash", to the clipboard */
  async copyHash(label: string): Promise<void> {
    await this.page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await this.dataTab('Hashes').click()
    const hash = this.transactionData.locator('dl > div').filter({ hasText: label })
    await hash.getByRole('button', { name: 'Copy to clipboard' }).click()
  }

  /** The text on the clipboard */
  clipboardText(): Promise<string> {
    return this.page.evaluate(() => navigator.clipboard.readText())
  }

  private sectionToggle(title: string): Locator {
    return this.drawer.getByRole('button', { name: new RegExp(`^${title}$`, 'i') })
  }

  private section(title: string): Locator {
    return this.drawer.locator('section').filter({ has: this.sectionToggle(title) })
  }
}
