import { type Page, type Locator } from '@playwright/test'

/** The Safe Shield widget beside a transaction review */
export class SafeShieldPage {
  /** The header once the analysis has ended, also when a check was unavailable */
  readonly finishedStatus: Locator
  /** The Safe Pro recipient card; its header shows the most severe finding, the findings show when it is expanded */
  readonly recipientCard: Locator
  /** The critical finding for a Safe that is not in the user's accounts */
  readonly untrustedSafeFinding: Locator
  /** The recipient card when it leads with the allowlist's verdict on the transaction on screen */
  readonly recipientOnAllowlist: Locator
  readonly recipientNotOnAllowlist: Locator
  /** The threat analysis' findings that call the transaction on screen a malicious or a moderate threat */
  readonly threatFindings: Locator

  constructor(page: Page) {
    const widget = page.getByTestId('safe-shield-widget')
    this.finishedStatus = widget.getByTestId('safe-shield-status').filter({ hasNotText: /Copilot|Analyzing/ })
    this.recipientCard = widget.getByTestId('recipient-analysis-group-card')
    this.untrustedSafeFinding = widget.getByText('Not in your accounts', { exact: true })
    this.recipientOnAllowlist = this.recipientCard.getByText('On the recipient allowlist', { exact: true })
    this.recipientNotOnAllowlist = this.recipientCard.getByText('Not on the recipient allowlist', { exact: true })
    this.threatFindings = widget
      .getByTestId('threat-analysis-group-card')
      .getByText(/(Malicious|Moderate) threat detected/)
  }

  /** Expand the recipient card to list one finding per check */
  async expandRecipientCard(): Promise<void> {
    await this.recipientCard.click()
  }

  /** The recipient finding with this description, as the gateway or the browser check words it */
  recipientFinding(description: string): Locator {
    return this.recipientCard.getByText(description, { exact: true })
  }
}
