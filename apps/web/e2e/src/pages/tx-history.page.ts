/**
 * Transaction history Page Object.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the
 * test file, never here. Waiting (waitFor / waitForResponse) is allowed.
 */
import { type Page, type Locator } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class TxHistoryPage {
  readonly transactions: Locator
  readonly filterButton: Locator
  readonly applyFilterButton: Locator
  readonly feesPayer: Locator

  constructor(private readonly page: Page) {
    this.transactions = page.getByTestId('transaction-item')
    this.filterButton = page.getByRole('button', { name: 'Filter' })
    this.applyFilterButton = page.getByTestId('apply-btn')
    this.feesPayer = page.getByTestId('history-fees-paid-from')
  }

  /** Open the history of the Safe (`sep:0x…`) and wait until CGW answers the history request */
  async goto(safe: string): Promise<void> {
    const history = this.page.waitForResponse(
      (response) => response.url().includes('/transactions/history') && response.request().method() === 'GET',
    )
    await this.page.goto(`${ROUTES.transactionsHistory}?safe=${safe}`)
    const response = await history
    if (!response.ok()) {
      throw new Error(`The history request answered ${response.status()}: ${response.url()}`)
    }
  }

  /** The history row of the Safe transaction that was executed with `nonce` */
  transactionWithNonce(nonce: number): Locator {
    return this.transactions.filter({ has: this.page.getByTestId('nonce').getByText(String(nonce), { exact: true }) })
  }

  /** Expand the row of `transaction` to its details */
  async expand(transaction: Locator): Promise<void> {
    await transaction.click()
  }

  /** Filter the history by the transaction type labelled `type`, e.g. "Incoming" */
  async filterByType(type: string): Promise<void> {
    await this.filterButton.click()
    await this.page.getByRole('radio', { name: type }).click()
    await this.applyFilterButton.click()
  }

  /** Filter the outgoing history by `recipient`, matched as `match` */
  async filterOutgoingByRecipient(recipient: string, match: 'Who was paid' | 'Address called'): Promise<void> {
    await this.filterButton.click()
    await this.page.getByRole('radio', { name: 'Outgoing' }).click()
    await this.page.getByLabel('Recipient', { exact: true }).fill(recipient)
    await this.page.getByRole('radio', { name: match }).check()
    await this.applyFilterButton.click()
  }

  /** The rows whose type label is `label`, e.g. "Received" or "Sent" */
  transactionsLabelled(label: string): Locator {
    return this.transactions.filter({ hasText: label })
  }

  /** The rows that show `status`, e.g. "Success" */
  transactionsWithStatus(status: string): Locator {
    return this.transactions.filter({ has: this.page.getByTestId('tx-status-label').getByText(status) })
  }
}
