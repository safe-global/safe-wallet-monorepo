import type { ReactElement } from 'react'
import { cn } from '@safe-global/views/utils/cn'
import type { QueueTxConflicts } from '../../types'
import { PanelLinkRow } from '../Panel'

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

/** What the transaction waits on and competes with, as Summary rows under its nonce */
export const renderNonceConflicts = ({ runsAfter, sameNonce }: QueueTxConflicts, nonce?: number): ReactElement[] => {
  const others = sameNonce.length
  return [
    ...(runsAfter
      ? [
          runsAfter.onOpen ? (
            <PanelLinkRow key="runs-after" onClick={runsAfter.onOpen}>
              <RunsAfterText {...runsAfter} />
            </PanelLinkRow>
          ) : (
            <RunsAfterText key="runs-after" {...runsAfter} />
          ),
        ]
      : []),
    ...(others > 0
      ? [
          <div key="same-nonce">
            <p className="text-sm font-medium text-warning-strong">
              {others + 1} transactions at #{nonce}
            </p>
            <p className="text-xs text-muted-foreground">
              Only one can execute. Once it does, the {others === 1 ? 'other becomes' : 'others become'} invalid.
            </p>
          </div>,
        ]
      : []),
    ...sameNonce.map((other) => (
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
    )),
  ]
}
