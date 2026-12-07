import type { ReactElement } from 'react'
import { Badge } from '@safe-global/views/components/ui/badge'
import type { QueueTxRow, QueueTxSecurityIssue, QueueTxSeverity } from '../../types'
import { PanelRow } from '../Panel'
import RowValue, { type RenderParty } from './RowValue'

const TAG_VARIANTS: Record<QueueTxSeverity, 'destructive' | 'warning' | 'outline' | 'success'> = {
  critical: 'destructive',
  warning: 'warning',
  info: 'outline',
  ok: 'success',
}

/**
 * One PanelRow per row, for a PanelSection's children. `leading` reads each row left to right. A security issue
 * naming a row puts its tag beside the value.
 */
export const renderRows = (
  rows: QueueTxRow[],
  renderParty: RenderParty,
  leading = false,
  issues: QueueTxSecurityIssue[] = [],
): ReactElement[] =>
  rows.map((row) => {
    const issue = issues.find((candidate) => candidate.row === row.label && candidate.tag)
    const value = <RowValue value={row.value} renderParty={renderParty} />
    return (
      <PanelRow
        key={row.id ?? row.label}
        label={row.label}
        stacked={row.value.kind === 'party' && !row.value.inline}
        leading={leading}
      >
        {issue ? (
          <span className="flex min-w-0 flex-wrap items-start gap-2">
            {value}
            <Badge variant={TAG_VARIANTS[issue.severity]} className="mt-0.5">
              {issue.tag}
            </Badge>
          </span>
        ) : (
          value
        )}
      </PanelRow>
    )
  })
