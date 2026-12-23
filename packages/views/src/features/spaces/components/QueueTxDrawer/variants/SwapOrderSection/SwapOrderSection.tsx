import type { ReactElement } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection } from '../../components/Panel/Panel'
import { useSectionOpen } from '../../components/Panel/useSectionOpen'
import { renderRows } from '../../components/RowValue/rows'
import type { RenderParty } from '../../components/RowValue/RowValue'
import type { SectionHeading, SwapOrderSectionProps } from '../types'
import { sectionHeading } from '../heading'
import ActionList from '../ActionList/ActionList'

const SwapOrderSection = ({
  status,
  rows,
  actions,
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
    // Status is also a row, so a heading with its own action leaves it out
    <PanelSection {...sectionHeading(heading, 'Swap order', heading?.action ? undefined : statusLabel)} {...section}>
      {renderRows(rows, renderParty)}
      {actions && <ActionList actions={actions} renderParty={renderParty} />}
    </PanelSection>
  )
}

export default SwapOrderSection
