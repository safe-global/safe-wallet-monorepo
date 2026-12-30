/**
 * Type definitions for the trusted Safes modal
 *
 * Used by the TrustedSafesModal component for selecting safes to pin.
 */

import type { SafeItem, MultiChainSafeItem } from '@safe-global/views/hooks/safes/types'

/** A safe item for the modal - extends SafeItem with similarity data. Selection lives in `selectedAddresses`. */
export interface SelectableSafe extends SafeItem {
  /** Bucket key if flagged for similarity */
  similarityGroup?: string
}

/** A multichain safe item for the modal */
export interface SelectableMultiChainSafe extends Omit<MultiChainSafeItem, 'safes'> {
  safes: SelectableSafe[]
  /** Bucket key if flagged for similarity */
  similarityGroup?: string
}

/** Union type for all selectable items */
export type SelectableItem = SelectableSafe | SelectableMultiChainSafe

/** Type guard to check if an item is a multichain safe */
export const isSelectableMultiChainSafe = (item: SelectableItem): item is SelectableMultiChainSafe => {
  return 'safes' in item && Array.isArray(item.safes)
}
