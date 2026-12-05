const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency', fallback: 'none' })

/** "EUR · Euro", or the bare code when it has no known name. */
export const currencyLabel = (code: string): string => {
  const name = currencyNames.of(code.toUpperCase())
  return name ? `${code} · ${name}` : code
}

export const toCurrencyOptions = (codes: string[]): { value: string; label: string }[] =>
  codes.map((code) => ({ value: code, label: currencyLabel(code) }))
