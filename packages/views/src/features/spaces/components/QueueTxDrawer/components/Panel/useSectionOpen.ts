import { useState } from 'react'
import type { SectionsState } from '../../types'

/** A section's open state: its default, overridden each time "Expand all" or "Collapse all" is pressed */
export const useSectionOpen = (
  sections: SectionsState,
  defaultOpen = false,
): { open: boolean; onOpenChange: (open: boolean) => void } => {
  const target = sections.mode === 'expanded' ? true : sections.mode === 'collapsed' ? false : defaultOpen
  const [open, setOpen] = useState(target)
  const [appliedVersion, setAppliedVersion] = useState(sections.version)
  if (appliedVersion !== sections.version) {
    setAppliedVersion(sections.version)
    setOpen(target)
  }
  return { open, onOpenChange: setOpen }
}
