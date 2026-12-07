import type { ReactElement } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@safe-global/views/components/ui/avatar'
import { Badge, BadgeDot } from '@safe-global/views/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import type { QueueTxStatus, QueueTxSummary, SectionsState } from '../../types'
import { PanelRow, PanelSection, useSectionOpen } from '../Panel'
import { renderRows, type RenderParty } from '../RowValue'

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
  sections: SectionsState
  renderParty: RenderParty
}

/** What the queue row shows, in full, read left to right: who it goes from and to, the amount, network, nonce and time */
const SummarySection = ({ summary, sections, renderParty }: SummarySectionProps): ReactElement | null => {
  // Open on first view, so the drawer shows what the transaction does before anything else
  const section = useSectionOpen(sections, true)
  if (!summary.status && !summary.app && summary.rows.length === 0) return null
  return (
    <PanelSection title="Summary" rightNode={summary.status && <StatusChip status={summary.status} />} {...section}>
      {summary.app && (
        <PanelRow label="App" leading>
          <span className="flex items-center gap-2">
            <Avatar size="xs" className="size-5">
              {summary.app.logoUri && <AvatarImage src={summary.app.logoUri} alt="" />}
              <AvatarFallback>{summary.app.name.slice(0, 1)}</AvatarFallback>
            </Avatar>
            {summary.app.name}
          </span>
        </PanelRow>
      )}
      {renderRows(summary.rows, renderParty, true)}
    </PanelSection>
  )
}

export default SummarySection
