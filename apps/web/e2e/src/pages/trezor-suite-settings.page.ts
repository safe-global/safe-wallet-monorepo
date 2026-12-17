import { type BrowserContext, type Locator, type Page } from '@playwright/test'

const DEVICE_SETTINGS_URL = 'https://suite.trezor.io/web/settings/device'

/**
 * Trezor Suite Web's device settings, in a tab of the test's browser context. Suite Web keeps its settings in the
 * browser, so the popup that Trezor Connect opens later in the same context uses them.
 */
export class TrezorSuiteSettingsPage {
  readonly analyticsConfirm: Locator
  readonly authenticityCheckButton: Locator
  readonly authenticityCheckUnderstood: Locator
  readonly turnOffAuthenticityCheck: Locator
  readonly settingsChanged: Locator

  private constructor(private readonly page: Page) {
    this.analyticsConfirm = page.getByRole('button', { name: 'Confirm', exact: true })
    this.authenticityCheckButton = page.getByTestId(
      '@settings/device/open-device-authenticity-check-opt-out-modal-button',
    )
    this.authenticityCheckUnderstood = page.getByTestId('@device-authenticity/checkbox')
    this.turnOffAuthenticityCheck = page.getByTestId('@device-authenticity/opt-out-button')
    this.settingsChanged = page.getByText('Settings changed successfully')
  }

  static async open(context: BrowserContext): Promise<TrezorSuiteSettingsPage> {
    const page = await context.newPage()
    await page.goto(DEVICE_SETTINGS_URL)
    return new TrezorSuiteSettingsPage(page)
  }

  /**
   * Turns off Suite's device authenticity check for this browser context only, then closes the tab so that the
   * popup can take the device. An emulator always fails the check, and Suite then blocks it.
   */
  async turnOffDeviceAuthenticityCheck(): Promise<void> {
    await this.analyticsConfirm.click()
    await this.authenticityCheckButton.click()
    await this.authenticityCheckUnderstood.click()
    await this.turnOffAuthenticityCheck.click()
    await this.settingsChanged.first().waitFor()
    await this.page.close()
  }
}
