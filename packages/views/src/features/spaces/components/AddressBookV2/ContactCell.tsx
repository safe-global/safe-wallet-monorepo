import { useEffect, useState, type ReactNode } from 'react'
import { Check, Copy, HardDrive } from 'lucide-react'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import ExplorerButton from '@safe-global/views/components/common/ExplorerButton'
import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { cn } from '@safe-global/views/utils/cn'
import GroupedAddress from './GroupedAddress'

const COPIED_MS = 1500

export const CONTACT_AVATAR_SIZE = 32

// Full address in monospace + copy + explorer, with a few px to spare
const ADDRESS_ROW_WIDTH = 389
// gap-x-3
const AVATAR_GAP = 12
// Table cell padding, left + right
const CELL_PADDING = 24

export const CONTACT_CELL_MIN_WIDTH = CONTACT_AVATAR_SIZE + AVATAR_GAP + ADDRESS_ROW_WIDTH + CELL_PADDING
/** A neutral stand-in for the identicon, derived from the address so rows stay distinguishable. */
export const AddressAvatar = ({ address, size = CONTACT_AVATAR_SIZE }: { address: string; size?: number }) => {
  const hue = parseInt(address.slice(2, 6), 16) % 360
  return (
    <span
      aria-hidden="true"
      className="shrink-0 rounded-full"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, hsl(${hue} 70% 60%), hsl(${(hue + 60) % 360} 70% 45%))`,
      }}
    />
  )
}

const CopyAddress = ({ address }: { address: string }) => {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) {
      return
    }
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost-muted"
            size="icon-xs"
            aria-label="Copy address"
            onClick={(event) => {
              event.stopPropagation()
              navigator.clipboard?.writeText(address).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }}
          />
        }
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </TooltipTrigger>
      <TooltipContent>{copied ? 'Copied' : 'Copy address'}</TooltipContent>
    </Tooltip>
  )
}

type ContactCellProps = {
  name: string
  address: string
  isLocal?: boolean
  /** In the compact table the name wraps instead of truncating. */
  isCompact?: boolean
  /** The identicon. Defaults to a neutral gradient avatar. */
  avatar?: ReactNode
  explorerLink?: { href: string; title: string }
  /** Shown after the name, such as a status badge. */
  badge?: ReactNode
}

/** Name and full address in one cell, so the address is always visible in full. */
const ContactCell = ({
  name,
  address,
  isLocal = false,
  isCompact = false,
  avatar,
  explorerLink,
  badge,
}: ContactCellProps) => {
  const checksummed = checksumAddress(address)

  return (
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5">
      <span className="row-span-2 flex shrink-0 self-center">{avatar ?? <AddressAvatar address={checksummed} />}</span>
      <div
        className={cn('flex min-w-0 items-center gap-1.5 overflow-hidden font-bold', badge && isCompact && 'flex-wrap')}
      >
        {isLocal && <HardDrive className="text-muted-foreground size-4 shrink-0" aria-label="Local contact" />}
        <Tooltip>
          <TooltipTrigger className={cn('min-w-0 text-left', !isCompact && 'truncate')}>{name}</TooltipTrigger>
          <TooltipContent>{name}</TooltipContent>
        </Tooltip>
        {badge && <span className="inline-flex shrink-0 font-normal">{badge}</span>}
      </div>
      <div className={cn('col-start-2 flex items-center gap-1', isCompact && 'flex-wrap')}>
        {/* Compact: the groups and buttons wrap in one row, so the pinned column never forces a scroll */}
        <GroupedAddress address={checksummed} className={isCompact ? 'contents' : undefined} />
        <CopyAddress address={checksummed} />
        {explorerLink && <ExplorerButton {...explorerLink} className="text-muted-foreground hover:text-foreground" />}
      </div>
    </div>
  )
}

export default ContactCell
