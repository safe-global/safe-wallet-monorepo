/**
 * The recipient allowlist of a Workspace's Policies page: its setup flow, its row in the policies table and its panel.
 *
 * Rule: Page Objects hold locators and actions only. Assertions belong in the test.
 */
import { type Locator, type Page } from '@playwright/test'
import { short } from '../../environment/scenarios/chain.mjs'

// The flow reads the Safe's guard slots and its tokens from the RPC and CGW before it offers the sections
const FORM_LOAD_TIMEOUT_MS = 30_000

/** The change a row of an allowlist is in, as the tag beside its name says; the row of the rules in force has none */
export type AllowlistRowChange = 'setup' | 'edit' | 'removal' | 'guard-removal' | 'cancel-edit' | 'cancel-removal'

export class RecipientAllowlistPage {
  /** The catalogue's tile, shown while the Workspace has no policies */
  readonly setPolicyButton: Locator
  /** The policies list's button, shown once the Workspace has policies */
  readonly addPolicyButton: Locator
  readonly safeAccountSelector: Locator
  /** One card per token, holding the recipients of that token */
  readonly tokenCards: Locator
  readonly nextButton: Locator
  /** One row per call of the reviewed transaction, in execution order: "<n> <target>: <method>" */
  readonly setupCalls: Locator
  /** The rules of the configuring call, listed once its row is expanded */
  readonly rules: Locator
  /** The panel of an allowlist, opened from its table row */
  readonly panel: Locator
  /** The panel's status tags: the change the allowlist is in, if any, then the status */
  readonly panelStatus: Locator
  /** The panel's main action: opens the review of the apply, or of the queued transaction while it is signed */
  readonly reviewTransactionButton: Locator
  /** The panel's action while a requested change waits out the guard's delay, offered disabled */
  readonly disabledPanelAction: Locator
  readonly editButton: Locator
  /** In the panel of the rules in force: opens the review of the removal request */
  readonly removeButton: Locator
  /** The panel's action once a removal is applied: opens the review of the transaction that takes the guard off */
  readonly removeGuardButton: Locator
  /** The panel's action once a requested change expired */
  readonly discardButton: Locator
  /** In the panel of a fully signed transaction that waits for a lower nonce: opens the queue of the Safe */
  readonly queueLink: Locator
  /** Why the panel of the rules in force offers no change, with a link to the transaction in the queue */
  readonly queuedChangeNote: Locator
  readonly queuedTransactionLink: Locator
  /** In the panel of a requested edit: opens the review of the transaction that cancels it */
  readonly cancelEditButton: Locator
  /** In the panel of a requested removal: opens the review of the transaction that cancels it */
  readonly cancelRemovalButton: Locator
  /** In the panel of a change whose cancel is queued: opens the panel of the cancel */
  readonly viewCancelButton: Locator
  /** In the panel of a queued transaction that can no longer do anything: opens the reject flow of the Safe */
  readonly rejectTransactionButton: Locator
  /** The review's summary of a cancel: the change it stops and the rules that stay in force */
  readonly cancelSummary: Locator
  /** The calls of a policy guard transaction in the details that the Safe's own queue and history show */
  readonly safeTransactionCalls: Locator

  constructor(private readonly page: Page) {
    this.setPolicyButton = page.getByRole('button', { name: 'Set policy: Recipient allowlist' })
    this.addPolicyButton = page.getByRole('button', { name: 'Add policy', exact: true })
    this.safeAccountSelector = page.getByTestId('safe-account-selector')
    this.tokenCards = page.getByTestId('allowlist-token-card')
    this.nextButton = page.getByTestId('recipient-allowlist-create-step').getByTestId('next-btn')
    this.setupCalls = page.getByTestId('allowlist-setup-actions').getByTestId('action-item')
    this.rules = page.getByTestId('allowlist-setup-actions').getByTestId('allowlist-rule')
    this.panel = page.getByRole('dialog', { name: 'Allowlist' })
    this.panelStatus = this.panel.getByTestId('allowlist-status-tags')
    this.reviewTransactionButton = this.panel.getByRole('button', { name: 'Review transaction' })
    this.disabledPanelAction = this.panel.getByRole('button', { disabled: true })
    this.editButton = this.panel.getByRole('button', { name: 'Edit', exact: true })
    this.removeButton = this.panel.getByRole('button', { name: 'Remove', exact: true })
    this.removeGuardButton = this.panel.getByRole('button', { name: 'Remove guard', exact: true })
    this.discardButton = this.panel.getByRole('button', { name: 'Discard', exact: true })
    this.queueLink = this.panel.getByRole('link', { name: 'Open queue' })
    this.queuedChangeNote = this.panel.getByTestId('queued-change-note')
    this.queuedTransactionLink = this.panel.getByRole('link', { name: 'View transaction' })
    this.cancelEditButton = this.panel.getByRole('button', { name: 'Cancel edit', exact: true })
    this.cancelRemovalButton = this.panel.getByRole('button', { name: 'Cancel removal', exact: true })
    this.viewCancelButton = this.panel.getByRole('button', { name: 'View cancel', exact: true })
    this.rejectTransactionButton = this.panel.getByRole('button', { name: 'Reject transaction', exact: true })
    this.cancelSummary = page.getByTestId('cancel-allowlist-summary')
    this.safeTransactionCalls = page.getByTestId('tx-policy-guard-rules').getByTestId('action-item')
  }

  /** Starts the setup from the catalogue tile, through the intro that opens before every setup */
  async startFromCatalogue(): Promise<void> {
    await this.setPolicyButton.click()
    await this.proceedFromIntro()
  }

  /** Starts the setup from Add policy, when the Workspace already lists policies */
  async startFromAddPolicy(): Promise<void> {
    await this.addPolicyButton.click()
    await this.page
      .getByRole('dialog', { name: 'Add policy' })
      .getByRole('button', { name: /Recipient allowlist/ })
      .click()
    await this.proceedFromIntro()
  }

  /** The intro's Set up stays disabled until the owner confirms that every other action is blocked */
  private async proceedFromIntro(): Promise<void> {
    const intro = this.page.getByTestId('recipient-allowlist-intro-dialog')
    await intro.getByRole('checkbox', { name: /I understand that anything not allowed/ }).click()
    await intro.getByRole('button', { name: 'Set up allowlist' }).click()
  }

  async selectSafe(safeName: string): Promise<void> {
    await this.safeAccountSelector.click()
    await this.page.getByRole('option').filter({ hasText: safeName }).click()
  }

  /** The chip that allows `label`, a token symbol or a recipient's name; only picked items have one */
  allowChip(label: string): Locator {
    return this.page.getByRole('button', { name: `Allow ${label}`, exact: true })
  }

  /** The card that allows `symbol`, once its token is picked */
  tokenCard(symbol: string): Locator {
    return this.tokenCards.filter({ has: this.allowChip(symbol) })
  }

  /** Waits until the form lists the Safe's tokens, then picks `symbol` in the last card, the one without a token */
  async pickToken(symbol: string): Promise<void> {
    const search = this.tokenCards.last().getByRole('combobox', { name: 'Search tokens by name or address' })
    await search.click({ timeout: FORM_LOAD_TIMEOUT_MS })
    await search.fill(symbol)
    await this.page
      .getByRole('option')
      .filter({ has: this.page.getByText(symbol, { exact: true }) })
      .click({ timeout: FORM_LOAD_TIMEOUT_MS })
  }

  /** Allows `address` for the token `symbol` by pasting it in the recipient search of its card */
  async addRecipient(symbol: string, address: string): Promise<void> {
    const search = this.tokenCard(symbol).getByRole('combobox', { name: 'Search contacts or paste an address' })
    await search.click({ timeout: FORM_LOAD_TIMEOUT_MS })
    await search.fill(address)
    await this.page.getByRole('option', { name: /New recipient/ }).click()
    await search.press('Escape')
  }

  /** Expands the configuring call, the first of the review, so that it lists its rules */
  async showRules(): Promise<void> {
    await this.setupCalls.first().click()
  }

  /** The rows of the Safe's allowlist, found by the Safe's short address that they show */
  private rowsOf(safeAddress: string): Locator {
    return this.page
      .getByRole('row')
      .filter({ hasText: 'Allowlist' })
      .filter({ hasText: short(safeAddress) })
  }

  /** The table row of the rules the Safe's allowlist has in force */
  row(safeAddress: string): Locator {
    return this.rowsOf(safeAddress).filter({ hasNot: this.page.getByTestId(/^policy-change-/) })
  }

  /** The table rows of a change to the Safe's allowlist, such as its setup or an edit, listed beside the rules in force */
  changeRows(safeAddress: string): Locator {
    return this.rowsOf(safeAddress).filter({ has: this.page.getByTestId(/^policy-change-/) })
  }

  /** The table row of one change to the Safe's allowlist, such as an edit or the cancel of that edit */
  changeRow(safeAddress: string, change: AllowlistRowChange): Locator {
    return this.rowsOf(safeAddress).filter({ has: this.page.getByTestId(`policy-change-${change}`) })
  }

  /** Opens the panel of the rules in force, or with `change` the panel of the row of that change */
  async openPanel(safeAddress: string, change?: AllowlistRowChange): Promise<void> {
    const rule = change ? `Allowlist ${change.replace('-', ' ')}` : 'Allowlist'
    await this.page.getByRole('button', { name: `Open ${rule} for ${short(safeAddress)}` }).click()
  }

  /** The panel's island of the token `symbol`, which lists the recipients the token can be sent to */
  tokenIsland(symbol: string): Locator {
    return this.panel
      .getByTestId('allowlist-token-island')
      .filter({ has: this.page.getByTestId('allowlist-token-symbol').getByText(symbol, { exact: true }) })
  }

  /** The recipients in the panel's island of the token `symbol` */
  islandRecipients(symbol: string): Locator {
    return this.tokenIsland(symbol).getByTestId('allowlist-recipient')
  }

  /** Not Escape: the pointer rests where the row was clicked, and a tooltip it opens there takes the first Escape */
  async closePanel(): Promise<void> {
    await this.panel.getByRole('button', { name: 'Close', exact: true }).click()
    await this.panel.waitFor({ state: 'hidden' })
  }
}
