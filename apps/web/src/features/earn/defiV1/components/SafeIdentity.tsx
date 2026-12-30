import { useState } from 'react'
import { Copy } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import Identicon from '@safe-global/views/components/common/Identicon'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { cn } from '@safe-global/views/utils/cn'
import CopyTooltip from '@/components/common/CopyTooltip'
import { workspaceSafe } from '../opportunities'

/** Short address that shows the full one on hover, expands on click, and copies from the icon next to it. */
export const ExpandableAddress = ({ address, className }: { address: string; className?: string }) => {
  const [expanded, setExpanded] = useState(false)
  return (
    <span className={cn('flex min-w-0 items-center gap-1', className)}>
      <Tooltip delay={300}>
        <TooltipTrigger
          render={
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((open) => !open)}
              className={cn('cursor-pointer text-left hover:text-foreground', expanded ? 'break-all' : 'shrink-0')}
              data-testid="expandable-address"
            />
          }
        >
          {expanded ? address : shortenAddress(address)}
        </TooltipTrigger>
        <TooltipContent>{expanded ? 'Show less' : address}</TooltipContent>
      </Tooltip>
      <CopyTooltip text={address}>
        <button
          type="button"
          aria-label="Copy address"
          className="flex shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
        >
          <Copy className="size-3.5" />
        </button>
      </CopyTooltip>
    </span>
  )
}

/** Identicon, the name when the Safe has one, and the short address; `interactive` lets the address expand and copy. */
export const SafeIdentity = ({ address, interactive = false }: { address: string; interactive?: boolean }) => {
  const name = workspaceSafe(address)?.name
  const muted = name && 'text-muted-foreground'
  return (
    <span className={cn('flex min-w-0 items-center gap-2', interactive && 'flex-wrap gap-y-1')}>
      <Identicon address={address} size={20} />
      {name && <span className="truncate">{name}</span>}
      {interactive ? (
        <ExpandableAddress address={address} className={cn('font-normal', muted)} />
      ) : (
        <span className={cn('shrink-0', muted)}>{shortenAddress(address)}</span>
      )}
    </span>
  )
}

export const CopyableAddress = ({ address }: { address: string }) => (
  <CopyTooltip text={address}>
    <button
      type="button"
      className="flex max-w-full cursor-pointer items-center gap-1 text-left font-mono break-all text-muted-foreground hover:text-foreground"
      data-testid="deposit-from-address"
    >
      {address}
      <Copy className="size-3 shrink-0" />
    </button>
  </CopyTooltip>
)
