import type { ReactElement } from 'react'
import type { SectionsState } from '../../types'
import { PanelSection, useSectionOpen } from '../../components/Panel'
import { renderRows, type RenderParty } from '../../components/RowValue'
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
