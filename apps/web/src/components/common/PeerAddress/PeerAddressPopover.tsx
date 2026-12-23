import type { ReactElement, ReactNode } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'

/** Hover opens it as before; Enter, click and tap open it with focus inside, so keyboard and touch users reach the controls. */
const PeerAddressPopover = ({
  trigger,
  triggerLabel,
  triggerClassName,
  children,
}: {
  trigger: ReactNode
  /** Accessible name when `trigger` has no text, e.g. an icon. */
  triggerLabel?: string
  triggerClassName?: string
  children: ReactNode
}): ReactElement => (
  <Popover>
    <PopoverTrigger openOnHover delay={0} aria-label={triggerLabel} className={triggerClassName}>
      {trigger}
    </PopoverTrigger>
    <PopoverContent side="top" sideOffset={8} variant="tooltip" className="w-fit max-w-none">
      {children}
    </PopoverContent>
  </Popover>
)

export default PeerAddressPopover
