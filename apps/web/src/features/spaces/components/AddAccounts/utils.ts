import type { SafeItem } from '@safe-global/views/hooks/safes/types'
import type { SafeItems } from '@/hooks/safes/useAllSafes'
import { _groupAndSort, flattenSafeItems, type AllSafeItems } from '@/hooks/safes/useAllSafesGrouped'
import { getSafeId } from '@safe-global/views/features/spaces/components/SelectSafesOnboarding/utils/safeIds'

type SortComparator = (a: AllSafeItems[number], b: AllSafeItems[number]) => number

export type PickerSections = {
  workspaceSafes: AllSafeItems
  otherSafes: AllSafeItems
}

/**
 * Splits the picker into the Safes already in the Workspace and the user's other Safes.
 *
 * An address with any chain in the Workspace goes to the Workspace section with all its chains,
 * because one address uses one seat and its chains must stay in one row.
 */
export const splitPickerSafes = (
  spaceSafes: AllSafeItems,
  mySafes: SafeItems,
  sortComparator: SortComparator,
): PickerSections => {
  const workspaceFlat = flattenSafeItems(spaceSafes)
  const workspaceKeys = new Set(workspaceFlat.map(getSafeId))
  const workspaceAddresses = new Set(workspaceFlat.map((safe) => safe.address))

  const notYetInWorkspace = mySafes.filter((safe) => !workspaceKeys.has(getSafeId(safe)))
  const isWorkspaceAddress = (safe: SafeItem) => workspaceAddresses.has(safe.address)

  return {
    workspaceSafes: _groupAndSort([...workspaceFlat, ...notYetInWorkspace.filter(isWorkspaceAddress)], sortComparator),
    otherSafes: _groupAndSort(
      notYetInWorkspace.filter((safe) => !isWorkspaceAddress(safe)),
      sortComparator,
    ),
  }
}
