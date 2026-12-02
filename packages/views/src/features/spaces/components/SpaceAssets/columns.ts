export const ASSETS_COLUMNS = ['Toggle', 'Asset', 'Network', 'Price', 'Balance', 'Weight', 'Value'] as const

export type AssetsColumn = (typeof ASSETS_COLUMNS)[number]

/** Widths in px, cell padding included; Asset takes the rest. Toggle matches the queue's Nonce, so band labels line up */
export const ASSETS_COLUMN_WIDTHS: Record<AssetsColumn, number | undefined> = {
  Toggle: 64,
  Asset: undefined,
  Network: 152,
  Price: 112,
  Balance: 152,
  Weight: 88,
  // Fits a precise nine-figure value, such as $178,580,743.54
  Value: 168,
}

/** Asset keeps at least 200px */
export const ASSETS_TABLE_MIN_WIDTH = 'min-w-[936px]'
