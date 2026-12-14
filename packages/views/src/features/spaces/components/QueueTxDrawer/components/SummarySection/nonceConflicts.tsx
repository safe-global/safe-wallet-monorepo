import type { ReactElement } from 'react'
import { ChevronRight } from 'lucide-react'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import type { QueueTxConflicts, QueueTxRow } from '../../types'
import { LEADING_GRID, PanelLinkRow, PanelRow } from '../Panel/Panel'
import RowValue, { type RenderParty } from '../RowValue/RowValue'

const RunsAfter = ({ runsAfter }: { runsAfter: NonNullable<QueueTxConflicts['runsAfter']> }): ReactElement => {
  const text = (
    <>
      <span className="font-medium text-warning-strong">
        {runsAfter.blocked ? 'Blocked by' : 'Runs after'} #{runsAfter.nonce}
      </span>
      {runsAfter.earlier > 1 && <span> +{runsAfter.earlier - 1} earlier</span>}
      <span> · {runsAfter.detail}</span>
    </>
  )
  const className = 'text-left text-xs text-muted-foreground'
  return runsAfter.onOpen ? (
    <button
      type="button"
      onClick={runsAfter.onOpen}
      className={cn('flex cursor-pointer items-start gap-1 hover:text-foreground', className)}
    >
      <span>{text}</span>
      <ChevronRight aria-hidden className="mt-px size-3.5 shrink-0" />
    </button>
  ) : (
    <span className={className}>{text}</span>
  )
}

export const renderNonceRows = (
  row: QueueTxRow,
  { runsAfter, sameNonce }: QueueTxConflicts,
  renderParty: RenderParty,
): ReactElement[] => [
  <PanelRow key="nonce" label={row.label} leading stacked={!!runsAfter}>
    <span className="flex flex-col items-start gap-1">
      <RowValue value={row.value} renderParty={renderParty} />
      {runsAfter && <RunsAfter runsAfter={runsAfter} />}
    </span>
  </PanelRow>,
  ...sameNonce.map((other, index) => (
    <PanelLinkRow key={other.id} onClick={other.onOpen}>
      <span className={cn('min-w-0 flex-1 items-start', LEADING_GRID)}>
        <Typography variant="paragraph-small" className="text-warning-strong">
          Conflict
        </Typography>
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 truncate">{other.label}</span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{other.signatures}</span>
          </span>
          {index === 0 && (
            <span className="text-xs text-muted-foreground">Also at #{other.nonce} · only one can execute</span>
          )}
        </span>
      </span>
    </PanelLinkRow>
  )),
]
