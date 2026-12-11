import type { ReactElement, ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { cn } from '@safe-global/views/utils/cn'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import LazyTooltip from '../LazyTooltip/LazyTooltip'

type PartyInlineProps = {
  address: string
  name?: string
  /** 20px */
  avatar: ReactNode
  /** Beside the name, such as "Proposer" */
  tag?: string
  copied: boolean
  onCopy: () => void
}

/**
 * A party on one line, the full address in a tooltip: for who created it. With a mouse, the copy button covers the
 * line's end on hover or focus, so the line ends flush with the other rows; on touch it sits after the line.
 */
const PartyInline = ({ address, name, avatar, tag, copied, onCopy }: PartyInlineProps): ReactElement => (
  <span className="group/party relative flex min-w-0 items-center justify-end gap-1">
    <LazyTooltip
      render={
        <span
          tabIndex={0}
          role="group"
          aria-label={[name, address, tag].filter(Boolean).join(', ')}
          className="flex min-w-0 justify-end rounded-sm outline-hidden focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      }
      content={<span className="break-all font-mono">{address}</span>}
      contentClassName="max-w-xs whitespace-normal"
    >
      <span className="flex min-w-0 items-center justify-end gap-2">
        <span className="flex shrink-0">{avatar}</span>
        {name && <span className="min-w-0 truncate text-sm">{name}</span>}
        <span className="shrink-0 font-mono text-xs text-muted-foreground">{shortenAddress(address)}</span>
        {tag && <Badge variant="outline">{tag}</Badge>}
      </span>
    </LazyTooltip>
    {/* The panel's own surface, so on hover it covers the line's end */}
    <span
      className={cn(
        'flex shrink-0 rounded-md bg-card',
        'pointer-fine:absolute pointer-fine:right-0 pointer-fine:opacity-0',
        'pointer-fine:group-hover/party:opacity-100 pointer-fine:group-focus-within/party:opacity-100',
        copied && 'pointer-fine:opacity-100',
      )}
    >
      <Button
        variant="ghost-muted"
        size="icon-xs"
        aria-label={copied ? 'Address copied' : 'Copy address'}
        onClick={onCopy}
      >
        {copied ? <Check strokeWidth={ICON_STROKE} /> : <Copy strokeWidth={ICON_STROKE} />}
      </Button>
    </span>
  </span>
)

export default PartyInline
