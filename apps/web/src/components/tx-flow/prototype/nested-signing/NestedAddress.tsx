import { useEffect, useRef, useState, type MouseEvent, type ReactElement } from 'react'
import CopyIcon from '@/public/images/common/copy.svg'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { getBlockExplorerLink } from '@safe-global/utils/utils/chains'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Button, buttonVariants } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import LinkIcon from '@safe-global/views/assets/images/common/link.svg'
import AddressBookIcon from '@/public/images/sidebar/address-book.svg'
import EntryDialog from '@/components/address-book/EntryDialog'
import { useCurrentChain } from '@/hooks/useChains'
import { useAppDispatch } from '@/store'
import { showNotification } from '@/store/notificationsSlice'

// Arrow tip 4px above the identicon (the arrow sticks out ~5px past the box)
const TOOLTIP_OFFSET = 9
// Lets the pointer cross from the address to the tooltip's buttons
const TOOLTIP_CLOSE_DELAY_MS = 150
// Same size as the allowlist review screen
const IDENTICON_SIZE = 24

const CopyAddressIcon = ({ address }: { address: string }): ReactElement => {
  const dispatch = useAppDispatch()

  const copy = (event: MouseEvent) => {
    event.stopPropagation()
    navigator.clipboard
      .writeText(address)
      .then(() =>
        dispatch(
          showNotification({
            message: 'Address copied to clipboard',
            variant: 'info',
            groupKey: 'nested-copy-address',
          }),
        ),
      )
      .catch(() => undefined)
  }

  return (
    <Button variant="ghost" size="icon-xs" aria-label="Copy address" onClick={copy}>
      <CopyIcon aria-hidden className="size-4" />
    </Button>
  )
}

const ExplorerAddressIcon = ({ address }: { address: string }): ReactElement | null => {
  const chain = useCurrentChain()
  const link = chain ? getBlockExplorerLink(chain, address) : undefined
  if (!link) return null

  return (
    <a
      href={link.href}
      target="_blank"
      rel="noreferrer"
      aria-label={link.title}
      className={cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), 'text-inherit hover:text-inherit')}
    >
      <LinkIcon className="size-[18px]" />
    </a>
  )
}

const AddressBookAddressIcon = ({ address, name }: { address: string; name?: string }): ReactElement => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button variant="ghost" size="icon-xs" aria-label="Add to address book" onClick={() => setIsOpen(true)}>
        <AddressBookIcon className="size-4" />
      </Button>
      {isOpen && (
        <EntryDialog
          handleClose={() => setIsOpen(false)}
          defaultValues={{ name: name ?? '', address }}
          disableAddressInput
        />
      )}
    </>
  )
}

const FullAddress = ({ address, name }: { address: string; name?: string }): ReactElement => (
  <span className="flex items-center gap-1 whitespace-nowrap font-mono">
    {checksumAddress(address)}
    <CopyAddressIcon address={checksumAddress(address)} />
    <AddressBookAddressIcon address={checksumAddress(address)} name={name} />
    <ExplorerAddressIcon address={checksumAddress(address)} />
  </span>
)

export const ShortAddress = ({ address }: { address: string }): ReactElement => (
  <Typography variant="paragraph-mini" color="muted" className="font-mono leading-[normal]">
    {address.slice(0, 6)}
    {/* In a mono font each dot of "..." takes a full slot, so two of them are drawn closer */}
    <span className="tracking-[-0.25em]">..</span>.{address.slice(-4)}
  </Typography>
)

/** Identicon, name over a short address; hovering any of it opens the full address above the identicon. */
export const AddressIdentity = ({
  address,
  name,
  full = false,
  compact = false,
  iconSize,
}: {
  address: string
  name?: string
  full?: boolean
  /** One line: small identicon, name and full address in the compare box's value style */
  compact?: boolean
  iconSize?: number
}): ReactElement => {
  const [isOpen, setIsOpen] = useState(false)
  const closeTimer = useRef<number>(undefined)

  const show = () => {
    window.clearTimeout(closeTimer.current)
    setIsOpen(true)
  }
  const hide = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setIsOpen(false), TOOLTIP_CLOSE_DELAY_MS)
  }

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  return (
    <span className="flex w-fit min-w-0 items-center gap-2" onMouseEnter={show} onMouseLeave={hide}>
      <Tooltip open={isOpen} onOpenChange={(next) => (next ? show() : hide())}>
        <TooltipTrigger render={<span className="inline-flex shrink-0" />}>
          <Identicon address={address} size={iconSize ?? (compact ? 16 : IDENTICON_SIZE)} />
        </TooltipTrigger>
        <TooltipContent sideOffset={TOOLTIP_OFFSET} className="max-w-none" onMouseEnter={show} onMouseLeave={hide}>
          <FullAddress address={address} name={name} />
        </TooltipContent>
      </Tooltip>

      {compact ? (
        <span className="flex min-w-0 items-baseline gap-1.5 font-mono text-xs leading-5">
          {name && <span className="font-sans font-medium">{name}</span>}
          <span className="break-all text-[var(--color-text-primary)]">{checksumAddress(address)}</span>
        </span>
      ) : (
        <span className="flex min-w-0 flex-col items-start gap-1">
          {name && (
            <Typography variant="paragraph-small-medium" className="truncate leading-none">
              {name}
            </Typography>
          )}
          {full ? (
            <Typography variant="paragraph-mini" color="muted" className="break-all font-mono leading-[normal]">
              {checksumAddress(address)}
            </Typography>
          ) : (
            <ShortAddress address={address} />
          )}
        </span>
      )}
    </span>
  )
}
