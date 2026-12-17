import type { ReactElement } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection } from '../../components/Panel/Panel'
import { useSectionOpen } from '../../components/Panel/useSectionOpen'
import { renderRows } from '../../components/RowValue/rows'
import type { RenderParty } from '../../components/RowValue/RowValue'
import type { SwapOrderSectionProps } from '../types'

const SwapOrderSection = ({
  status,
  rows,
  sections,
  renderParty,
}: SwapOrderSectionProps & { sections: SectionsState; renderParty: RenderParty }): ReactElement => {
  const section = useSectionOpen(sections)
  return (
    <PanelSection
      title="Swap order"
      rightNode={status.tone === 'warning' ? <span className="text-warning-strong">{status.label}</span> : status.label}
      {...section}
    >
      {renderRows(rows, renderParty)}
    </PanelSection>
  )
}

export default SwapOrderSection
