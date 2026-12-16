import type { ReactElement, ReactNode } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection } from '../../components/Panel/Panel'
import { useSectionOpen } from '../../components/Panel/useSectionOpen'

/** The configurations a policy guard transaction sets, requests or withdraws, in place of its Batch or Contract call section */
const PolicyConfigurationsSection = ({
  sections,
  children,
}: {
  sections: SectionsState
  children: ReactNode
}): ReactElement => {
  const section = useSectionOpen(sections, true)
  return (
    <PanelSection title="Policy configurations" {...section}>
      {children}
    </PanelSection>
  )
}

export default PolicyConfigurationsSection
