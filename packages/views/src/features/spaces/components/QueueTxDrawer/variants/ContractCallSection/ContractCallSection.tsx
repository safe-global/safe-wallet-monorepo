import type { ReactElement } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection } from '../../components/Panel/Panel'
import { useSectionOpen } from '../../components/Panel/useSectionOpen'
import { renderRows } from '../../components/RowValue/rows'
import type { RenderParty } from '../../components/RowValue/RowValue'
import type { ContractCallSectionProps, SectionHeading } from '../types'
import { sectionHeading } from '../heading'

const ContractCallSection = ({
  rows,
  sections,
  renderParty,
  heading,
}: ContractCallSectionProps & {
  sections: SectionsState
  renderParty: RenderParty
  heading?: SectionHeading
}): ReactElement => {
  const section = useSectionOpen(sections, heading?.defaultOpen)
  return (
    <PanelSection {...sectionHeading(heading, 'Contract call')} {...section}>
      {renderRows(rows, renderParty)}
    </PanelSection>
  )
}

export default ContractCallSection
