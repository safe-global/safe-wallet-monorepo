import type { ReactElement, ReactNode } from 'react'
import { BookUser, Check, Copy, ExternalLink } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import type { QueuePartyActions } from '@safe-global/views/features/spaces/components/SpaceQueue/QueuePartyCard'

type PartyIdentityProps = Omit<QueuePartyActions, 'safeHref'> & {
  address: string
  name?: string
  /** 20px */
  avatar: ReactNode
  /** Beside the name, such as the Safe's network logo */
  badge?: ReactNode
  /** Says what the address is to this Safe, such as "This Safe" */
  tag?: string
}

/** An address in full, right-aligned with its lines sharing one left edge: checking it guards against address poisoning */
const PartyIdentity = ({
  address,
  name,
  avatar,
  badge,
  tag,
  copied,
  onCopy,
  explorer,
  onAddToAddressBook,
}: PartyIdentityProps): ReactElement => (
  <span className="flex min-w-0 justify-end">
    <span className="flex min-w-0 flex-col items-start gap-1">
      <span className="flex h-6 min-w-0 items-center gap-2">
        <span className="flex shrink-0">{avatar}</span>
        {name && <span className="min-w-0 truncate text-sm">{name}</span>}
        {badge}
        {tag && <Badge variant="outline">{tag}</Badge>}
        <span className="flex shrink-0 items-center gap-0.5">
          <Button
            variant="ghost-muted"
            size="icon-xs"
            aria-label={copied ? 'Address copied' : 'Copy address'}
            onClick={onCopy}
          >
            {copied ? <Check strokeWidth={ICON_STROKE} /> : <Copy strokeWidth={ICON_STROKE} />}
          </Button>
          {explorer && (
            <Button
              variant="ghost-muted"
              size="icon-xs"
              aria-label={`View on ${explorer.label}`}
              render={<a href={explorer.href} target="_blank" rel="noreferrer" />}
            >
              <ExternalLink strokeWidth={ICON_STROKE} />
            </Button>
          )}
          {onAddToAddressBook && (
            <Button variant="ghost-muted" size="icon-xs" aria-label="Add to address book" onClick={onAddToAddressBook}>
              <BookUser strokeWidth={ICON_STROKE} />
            </Button>
          )}
        </span>
      </span>
      <span className="break-all text-left font-mono text-xs text-muted-foreground">{address}</span>
    </span>
  </span>
)

export default PartyIdentity
