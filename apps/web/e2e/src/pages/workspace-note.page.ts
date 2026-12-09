/**
 * Workspace Note Page Object — the Workspace note of a transaction: its field on the review of a new transaction, and
 * its block on the transaction's page, with the author's Delete.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test file.
 */
import { type Page, type Locator } from '@playwright/test'
import { ROUTES } from '../data/constants'

export class WorkspaceNotePage {
  /** The note field of the review: a text area, or a disabled input when the user cannot write a note */
  readonly field: Locator
  /** What the field says under it: who can read the note, or why the user cannot write one */
  readonly fieldHelp: Locator
  /** The Workspace note of the transaction, set apart from the transaction data */
  readonly block: Locator
  readonly deleteButton: Locator
  readonly confirmDeleteButton: Locator
  /** The toast of a proposal that CGW saved without its note */
  readonly noteNotSavedWarning: Locator

  constructor(private readonly page: Page) {
    this.field = page.getByRole('textbox', { name: 'Workspace note' })
    this.fieldHelp = page.getByTestId('tx-note-alert')
    this.block = page.getByTestId('tx-note-block').filter({ hasText: 'Workspace note' })
    this.deleteButton = this.block.getByRole('button', { name: 'Delete', exact: true })
    this.confirmDeleteButton = page.getByRole('alertdialog').getByRole('button', { name: 'Delete note' })
    this.noteNotSavedWarning = page
      .getByRole('alert')
      .filter({ hasText: 'The transaction was created without its Workspace note.' })
  }

  /** Open the transaction's page in the Workspace, and wait until CGW has answered for its note */
  async openTransaction(safe: string, txId: string, workspaceId: string): Promise<void> {
    const noteLoaded = this.page.waitForResponse(
      (response) => response.url().includes(`/v1/spaces/${workspaceId}/transactions/notes?`) && response.ok(),
    )
    await this.page.goto(`${ROUTES.transactions}/tx?safe=${safe}&id=${txId}&spaceId=${workspaceId}`)
    await noteLoaded
  }

  /** Write `text` in the note field of the review */
  async write(text: string): Promise<void> {
    await this.field.fill(text)
  }

  /** Delete the note from its block and confirm "Delete this note?" */
  async delete(): Promise<void> {
    await this.deleteButton.click()
    await this.confirmDeleteButton.click()
  }
}
