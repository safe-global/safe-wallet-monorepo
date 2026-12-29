/**
 * Workspace Transactions Page Object — the Pending tab, which lists the queue of every Safe in a Workspace: its New
 * transaction button and Safe picker, and the queue rows with their signature gauge, Sign and Execute buttons and
 * actions menu.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Page, type Locator } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class WorkspaceTransactionsPage {
  readonly queueTable: Locator
  readonly rows: Locator
  readonly emptyQueue: Locator
  readonly newTransactionButton: Locator
  readonly safePicker: Locator
  readonly sendTokensButton: Locator
  readonly confirmDeleteButton: Locator
  /** The Workspace notes of every row, each a link to its transaction; a hidden note links to the plans instead */
  readonly notes: Locator
  /** The tooltip of a row's Workspace note, which holds the note's text, its author and when it was written */
  readonly noteTooltip: Locator

  constructor(private readonly page: Page) {
    this.queueTable = page.getByRole('table', { name: 'Pending transactions' })
    this.rows = this.queueTable.getByTestId('space-queue-row')
    this.emptyQueue = page.getByText('Pending transactions of your Safe accounts will appear here')
    this.newTransactionButton = page.getByRole('button', { name: 'New transaction' })
    this.safePicker = page.getByRole('dialog', { name: 'New transaction from' })
    this.sendTokensButton = page.getByTestId('send-tokens-btn')
    this.confirmDeleteButton = page.getByTestId('delete-tx-btn')
    this.notes = this.queueTable.getByRole('link', { name: /note for transaction \d+/i })
    this.noteTooltip = page.locator('[data-slot="tooltip-content"]').filter({ hasText: 'Transaction note · off-chain' })
  }

  async goto(workspaceId: string): Promise<void> {
    await this.page.goto(`${ROUTES.spacesTransactions}?spaceId=${workspaceId}`)
  }

  /** From New transaction, pick the Safe named `safeName` in the Workspace; the new-transaction flow opens */
  async newTransaction(safeName: string): Promise<void> {
    await this.newTransactionButton.click()
    await this.safePicker.getByTestId('safe-list-item').filter({ hasText: safeName }).click()
  }

  /** From New transaction, pick the Safe named `safeName` and open its send-tokens form */
  async startTransfer(safeName: string): Promise<void> {
    await this.newTransaction(safeName)
    await this.sendTokensButton.click()
  }

  /** The row of the transaction with `nonce`; a nonce is unique only in a Workspace with one queued Safe */
  row(nonce: number): Locator {
    return this.rows.filter({ has: this.actionsMenuButton(nonce) })
  }

  /** The row of the on-chain rejection at `nonce`, which reads "Cancels #<nonce>" beside the transaction it rejects */
  rejectionRow(nonce: number): Locator {
    return this.row(nonce).filter({ hasText: `Cancels #${nonce}` })
  }

  /** The signature gauge of `row`, named by the row's status and count, e.g. "Ready to sign. 1 of 3 signatures" */
  signatures(row: Locator): Locator {
    return row.getByRole('button', { name: / of \d+ signatures?$/ })
  }

  /** The Workspace note of `row`, named "Note for transaction <nonce>", or "Hidden note for …" without the plan */
  note(row: Locator): Locator {
    return row.getByRole('link', { name: /note for transaction \d+/i })
  }

  /** Hover the Workspace note of `row`, which opens its tooltip */
  async showNote(row: Locator): Promise<void> {
    await this.note(row).hover()
  }

  /** Each row's nonce, Safe and summary, signatures and status, without the relative time, which changes on its own */
  rowStates(): Promise<string[]> {
    return this.rows.evaluateAll((rows) =>
      rows.map((row) => {
        const cells = row.querySelectorAll('td')
        return [0, 1, 4, 5].map((cell) => cells[cell]?.innerText.trim() ?? '').join(' | ')
      }),
    )
  }

  /** Sign the transaction in `row`; its review opens for the row's Safe */
  async sign(row: Locator): Promise<void> {
    await row.getByRole('button', { name: 'Sign', exact: true }).click()
  }

  /** Execute the fully signed transaction in `row`; its review opens for the row's Safe */
  async execute(row: Locator): Promise<void> {
    await row.getByTestId('execute-tx-btn').click()
  }

  /** Start a transfer that replaces the transaction with `nonce`; the send-tokens form opens */
  async replace(nonce: number): Promise<void> {
    await this.chooseAction(nonce, 'Replace with a transfer')
  }

  /** Start an on-chain rejection of the transaction with `nonce`; its review opens */
  async reject(nonce: number): Promise<void> {
    await this.chooseAction(nonce, 'Reject')
  }

  /** Delete the transaction with `nonce` from the queue with the proposer's signature */
  async deleteFromQueue(nonce: number): Promise<void> {
    await this.chooseAction(nonce, 'Delete from queue')
    await this.confirmDeleteButton.click()
  }

  private actionsMenuButton(nonce: number): Locator {
    return this.page.getByRole('button', { name: `More actions for #${nonce}`, exact: true })
  }

  private async chooseAction(nonce: number, action: string): Promise<void> {
    await this.row(nonce)
      .getByRole('button', { name: `More actions for #${nonce}`, exact: true })
      .click()
    await this.page.getByRole('menuitem', { name: action, exact: true }).click()
  }
}
