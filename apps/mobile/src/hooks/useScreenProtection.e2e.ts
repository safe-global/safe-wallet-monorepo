export interface ScreenProtectionOptions {
  screenshot?: boolean
  record?: boolean
  appSwitcher?: boolean
}

/**
 * Custom hook to enable screen protection when the screen is focused
 * and disable it when the screen is unfocused.
 */
export const useScreenProtection = (
  _options: ScreenProtectionOptions = {
    screenshot: true,
    record: true,
    appSwitcher: true,
  },
) => {
  // DO nothing in e2e
}
