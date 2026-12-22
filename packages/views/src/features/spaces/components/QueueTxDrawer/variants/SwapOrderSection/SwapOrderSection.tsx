import type { ReactElement } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection } from '../../components/Panel/Panel'
import { useSectionOpen } from '../../components/Panel/useSectionOpen'
import { renderRows } from '../../components/RowValue/rows'
import type { RenderParty } from '../../components/RowValue/RowValue'
import type { SectionHeading, SwapOrderSectionProps } from '../types'
import { sectionHeading } from '../heading'

const SwapOrderSection = ({
  status,
  rows,
  sections,
  renderParty,
  heading,
}: SwapOrderSectionProps & {
  sections: SectionsState
  renderParty: RenderParty
  heading?: SectionHeading
}): ReactElement => {
  const section = useSectionOpen(sections, heading?.defaultOpen)
  const statusLabel =
    status.tone === 'warning' ? <span className="text-warning-strong">{status.label}</span> : status.label
  return (
    <PanelSection {...sectionHeading(heading, 'Swap order', statusLabel)} {...section}>
      {renderRows(rows, renderParty)}
    </PanelSection>
  )
}

export default SwapOrderSection
