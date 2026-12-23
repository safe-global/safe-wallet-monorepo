import { type Page, type Locator } from '@playwright/test'

/** The Safe Shield widget beside a transaction review */
export class SafeShieldPage {
  /** The Safe Pro recipient card; its header shows the most severe finding, the findings show when it is expanded */
  readonly recipientCard: Locator
  /** The critical finding for a Safe that is not in the user's accounts */
  readonly untrustedSafeFinding: Locator
  /** The policy guard's verdict on the transaction on screen: it lets the transaction through, or it refuses it */
  readonly policyPass: Locator
  readonly policyRefusal: Locator
  /** The threat analysis' findings that call the transaction on screen a malicious or a moderate threat */
  readonly threatFindings: Locator

  constructor(page: Page) {
    const widget = page.getByTestId('safe-shield-widget')
    const policyCheck = widget.getByTestId('policy-guard-check')
    this.recipientCard = widget.getByTestId('recipient-analysis-group-card')
    this.untrustedSafeFinding = widget.getByText('Not in your accounts', { exact: true })
    this.policyPass = policyCheck.filter({ hasText: 'Policy checks passed' })
    this.threatFindings = widget
      .getByTestId('threat-analysis-group-card')
      .getByText(/(Malicious|Moderate) threat detected/)
    this.policyRefusal = policyCheck.filter({ hasText: "This account's policies will refuse this transaction." })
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
