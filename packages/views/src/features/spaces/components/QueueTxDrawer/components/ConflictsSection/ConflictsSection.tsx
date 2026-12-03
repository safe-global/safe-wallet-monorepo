import type { ReactElement } from 'react'
import { Badge, BadgeDot } from '@safe-global/views/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { cn } from '@safe-global/views/utils/cn'
import type { QueueTxConflicts, QueueTxConflictsSummary, SectionsState } from '../../types'
import { hasConflicts, TONE_CLASSES } from '../../utils'
import { PanelLinkRow, PanelRow, PanelSection, useSectionOpen } from '../Panel'

const Summary = ({ summary }: { summary?: QueueTxConflictsSummary }): ReactElement | null => {
  if (!summary) return null
  if (summary.kind === 'chip') {
    return (
      <Badge variant="warning" size="status" shape="status">
        <BadgeDot />
        {summary.label}
      </Badge>
    )
  }
  return <span className={summary.tone && TONE_CLASSES[summary.tone]}>{summary.label}</span>
}

/** Why this can't simply be signed and executed: what it waits on, what it competes with, and its risk flags */
const ConflictsSection = ({
  conflicts,
  nonce,
  sections,
}: {
  conflicts: QueueTxConflicts
  nonce?: number
  sections: SectionsState
}): ReactElement | null => {
  const section = useSectionOpen(sections)
  if (!hasConflicts(conflicts)) return null
  const { runsAfter, sameNonce, flags } = conflicts
  const others = sameNonce.length

  return (
    <PanelSection title="Conflicts and checks" rightNode={<Summary summary={conflicts.summary} />} {...section}>
      {runsAfter &&
        (runsAfter.onOpen ? (
          <PanelLinkRow onClick={runsAfter.onOpen}>
            <RunsAfterText {...runsAfter} />
          </PanelLinkRow>
        ) : (
          <RunsAfterText {...runsAfter} />
        ))}
      {others > 0 && (
        <div>
          <p className="text-sm font-medium text-warning-strong">
            {others + 1} transactions at #{nonce}
          </p>
          <p className="text-xs text-muted-foreground">
            Only one can execute. Once it does, the {others === 1 ? 'other becomes' : 'others become'} invalid.
          </p>
        </div>
      )}
      {sameNonce.map((other) => (
        <PanelLinkRow key={other.id} onClick={other.onOpen}>
          <span
            className="shrink-0 text-sm tabular-nums text-muted-foreground"
            role="img"
            aria-label={`Nonce ${other.nonce}`}
          >
            {other.nonce}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm">{other.label}</span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{other.signatures}</span>
        </PanelLinkRow>
      ))}
      {flags.length > 0 && (
        <PanelRow label="Checks">
          <span className="flex flex-wrap justify-end gap-1">
            {flags.map((flag) => (
              <Tooltip key={flag.key}>
                <TooltipTrigger render={<span className="flex" tabIndex={0} />}>
                  <Badge variant={flag.variant}>{flag.label}</Badge>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs whitespace-normal">{flag.hint}</TooltipContent>
              </Tooltip>
            ))}
          </span>
        </PanelRow>
      )}
    </PanelSection>
  )
}

const RunsAfterText = ({
  nonce,
  earlier,
  detail,
  onOpen,
}: NonNullable<QueueTxConflicts['runsAfter']>): ReactElement => (
  <span className={cn('min-w-0', onOpen && 'flex-1')}>
    <span className="flex items-baseline gap-2 text-sm font-medium">
      Runs after #{nonce}
      {earlier > 1 && <span className="text-xs font-normal text-muted-foreground">+{earlier - 1} earlier</span>}
    </span>
    <span className="block truncate text-xs text-muted-foreground">{detail}</span>
  </span>
)

export default ConflictsSection
