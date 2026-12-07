import type { ReactElement } from 'react'
import type { QueueTxRow } from '../../types'
import { PanelRow } from '../Panel'
import RowValue, { type RenderParty } from './RowValue'

/** One PanelRow per row, for a PanelSection's children. `leading` reads each row left to right. */
export const renderRows = (rows: QueueTxRow[], renderParty: RenderParty, leading = false): ReactElement[] =>
  rows.map((row) => (
    <PanelRow
      key={row.id ?? row.label}
      label={row.label}
      stacked={row.value.kind === 'party' && !row.value.inline}
      leading={leading}
    >
      <RowValue value={row.value} renderParty={renderParty} />
    </PanelRow>
  ))
