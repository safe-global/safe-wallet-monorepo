import { type Page, type Locator } from '@playwright/test'

/**
 * Trezor Suite Web, which Trezor Connect opens in a popup on suite.trezor.io for each call. Before a call reaches the
 * device, Suite asks for analytics consent and whether the device was used before (once per browser context), then
 * for the wallet's permissions. It closes on its own after a call that the device approves, and shows the addresses
 * that it exported until the user closes it.
 */
export class TrezorConnectPopup {
  /** Confirms analytics consent, the wallet's permissions and the export of addresses */
  readonly confirm: Locator
  readonly usedBefore: Locator
  readonly usedBeforeCheckbox: Locator
  readonly continue: Locator
  readonly exportedAccounts: Locator
  readonly close: Locator

  constructor(private readonly popup: Page) {
    this.confirm = popup.getByRole('button', { name: 'Confirm', exact: true })
    // The checkbox input is hidden behind its label
    this.usedBefore = popup.getByText("Yes, I've used this Trezor before.", { exact: true })
    this.usedBeforeCheckbox = popup.getByRole('checkbox', { name: "Yes, I've used this Trezor before." })
    this.continue = popup.getByRole('button', { name: 'Continue', exact: true })
    this.exportedAccounts = popup.getByRole('heading', { name: 'Accounts exported successfully' })
    this.close = popup.getByRole('button', { name: 'Close', exact: true })
  }

  /** Answers the popup's questions until it closes. During a review on the device, it waits. */
  async answer(): Promise<void> {
    const nextStep = this.confirm.or(this.usedBefore).or(this.exportedAccounts).filter({ visible: true }).first()
    while (!this.popup.isClosed()) {
      try {
        await nextStep.waitFor()
        await this.answerVisibleQuestion()
      } catch (error) {
        if (!this.popup.isClosed()) {
          throw error
        }
      }
    }
  }

  private async answerVisibleQuestion(): Promise<void> {
    if (await this.confirm.isVisible()) {
      await this.confirm.click()
    } else if (await this.exportedAccounts.isVisible()) {
      await this.close.click()
    } else {
      if (!(await this.usedBeforeCheckbox.isChecked())) {
        await this.usedBefore.click()
      }
      await this.continue.click()
      await this.usedBefore.waitFor({ state: 'hidden' })
    }
  }
}
