import type { ReactElement } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection, useSectionOpen } from '../../components/Panel'
import { renderRows, type RenderParty } from '../../components/RowValue'
import type { SwapOrderSectionProps } from '../types'

const SwapOrderSection = ({
  expired,
  rows,
  sections,
  renderParty,
}: SwapOrderSectionProps & { sections: SectionsState; renderParty: RenderParty }): ReactElement => {
  const section = useSectionOpen(sections)
  return (
    <PanelSection
      title="Swap order"
      rightNode={expired ? <span className="text-warning-strong">Expired</span> : 'Open'}
      {...section}
    >
      {renderRows(rows, renderParty)}
    </PanelSection>
  )
}

export default SwapOrderSection
