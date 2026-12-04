import type { ReactElement, ReactNode } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@safe-global/views/components/ui/avatar'
import { Badge, BadgeDot } from '@safe-global/views/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import type { QueueTxStatus, QueueTxSummary, SectionsState } from '../../types'
import { PanelRow, PanelSection, useSectionOpen } from '../Panel'
import RowValue, { renderRows, type RenderParty } from '../RowValue'

const StatusChip = ({ status }: { status: QueueTxStatus }): ReactElement => (
  <Tooltip>
    <TooltipTrigger render={<span className="flex shrink-0" aria-label={`${status.label}. ${status.hint}`} />}>
      <Badge variant={status.tone} size="status" shape="status">
        <BadgeDot />
        {status.label}
      </Badge>
    </TooltipTrigger>
    <TooltipContent>{status.hint}</TooltipContent>
  </Tooltip>
)

type SummarySectionProps = {
  summary: QueueTxSummary
  /** The queue row's type tag */
  typeTag: ReactNode
  /** The queue row's summary, such as the amount sent */
  action: ReactNode
  sections: SectionsState
  renderParty: RenderParty
}

const SummarySection = ({ summary, typeTag, action, sections, renderParty }: SummarySectionProps): ReactElement => {
  // Open on first view, so the drawer shows what the transaction does before anything else
  const section = useSectionOpen(sections, true)
  return (
    <PanelSection title="Summary" rightNode={summary.status && <StatusChip status={summary.status} />} {...section}>
      <PanelRow label="Type">
        <span className="flex justify-end">{typeTag}</span>
      </PanelRow>
      {summary.app && (
        <PanelRow label="App">
          <span className="flex items-center justify-end gap-2">
            <Avatar size="xs" className="size-5">
              {summary.app.logoUri && <AvatarImage src={summary.app.logoUri} alt="" />}
              <AvatarFallback>{summary.app.name.slice(0, 1)}</AvatarFallback>
            </Avatar>
            {summary.app.name}
          </span>
        </PanelRow>
      )}
      <PanelRow label="Action">
        <span className="flex min-w-0 justify-end">{action}</span>
      </PanelRow>
      {renderRows(summary.rows, renderParty)}
      <PanelRow label="Proposed">{summary.proposed}</PanelRow>
      <PanelRow label="Created by" stacked={summary.createdBy.kind === 'party'}>
        <RowValue value={summary.createdBy} renderParty={renderParty} />
      </PanelRow>
    </PanelSection>
  )
}

export default SummarySection
