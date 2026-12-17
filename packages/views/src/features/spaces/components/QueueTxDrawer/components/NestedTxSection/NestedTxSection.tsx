import type { ReactElement, ReactNode } from 'react'
import { DrawerSection } from '@safe-global/views/components/common/Drawer/components/DrawerSection'
import type { SectionsState } from '../../types'
import { useSectionOpen } from '../Panel/useSectionOpen'

const NestedTxSection = ({
  nested,
  sections,
}: {
  nested?: ReactNode
  sections: SectionsState
}): ReactElement | null => {
  // Open by default: signers approve a bare hash otherwise
  const section = useSectionOpen(sections, true)
  if (!nested) {
    return null
  }
  return (
    <DrawerSection collapsible title="Original transaction" {...section}>
      {nested}
    </DrawerSection>
  )
}

export default NestedTxSection
