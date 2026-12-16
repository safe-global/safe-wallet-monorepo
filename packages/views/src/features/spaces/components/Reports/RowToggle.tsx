import type { MouseEvent, ReactElement, ReactNode } from 'react'

import { cn } from '@safe-global/views/utils/cn'

/** The keyboard and screen reader toggle of an expandable row, in its first cell. */
export const RowToggle = ({
  isOpen,
  onToggle,
  className,
  children,
}: {
  isOpen: boolean
  onToggle: () => void
  className?: string
  children: ReactNode
}): ReactElement => (
  <button
    type="button"
    aria-expanded={isOpen}
    className={cn(
      'inline-flex max-w-full items-center rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
      className,
    )}
    onClick={(event) => {
      event.stopPropagation()
      onToggle()
    }}
  >
    {children}
  </button>
)

/** Lets a mouse click anywhere on the row toggle it too; the row is no control of its own. */
export const rowClickProps = (onToggle: () => void) => ({
  onClick: (event: MouseEvent<HTMLTableRowElement>) => {
    event.stopPropagation()
    onToggle()
  },
})
