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
      {/* Addresses and rows that wrap by the viewport's width are cut off at the drawer's width */}
      <div className="wrap-anywhere [&_.md\:flex-nowrap]:flex-wrap! [&_*]:whitespace-normal!">{children}</div>
    </PanelSection>
  )
}

export default PolicyConfigurationsSection
