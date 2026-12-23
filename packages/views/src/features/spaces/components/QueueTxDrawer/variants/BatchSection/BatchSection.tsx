import type { ReactElement } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection } from '../../components/Panel/Panel'
import { useSectionOpen } from '../../components/Panel/useSectionOpen'
import type { RenderParty } from '../../components/RowValue/RowValue'
import { renderRows } from '../../components/RowValue/rows'
import type { BatchSectionProps, SectionHeading } from '../types'
import { sectionHeading } from '../heading'
import ActionList from '../ActionList/ActionList'

const BatchSection = ({
  title = 'Batch',
  summary,
  rows,
  actions,
  sections,
  renderParty,
  heading,
}: BatchSectionProps & {
  sections: SectionsState
  renderParty: RenderParty
  heading?: SectionHeading
}): ReactElement => {
  const section = useSectionOpen(sections, heading?.defaultOpen)
  return (
    <PanelSection {...sectionHeading(heading, title, summary)} {...section}>
      {renderRows(rows, renderParty)}
      {actions && <ActionList actions={actions} renderParty={renderParty} />}
    </PanelSection>
  )
}

export default BatchSection
