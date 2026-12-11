import type { ReactElement } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection } from '../../components/Panel/Panel'
import { useSectionOpen } from '../../components/Panel/useSectionOpen'
import { renderRows } from '../../components/RowValue/rows'
import type { RenderParty } from '../../components/RowValue/RowValue'
import type { ContractCallSectionProps } from '../types'

const ContractCallSection = ({
  rows,
  sections,
  renderParty,
}: ContractCallSectionProps & { sections: SectionsState; renderParty: RenderParty }): ReactElement => {
  const section = useSectionOpen(sections)
  return (
    <PanelSection title="Contract call" {...section}>
      {renderRows(rows, renderParty)}
    </PanelSection>
  )
}

export default ContractCallSection
