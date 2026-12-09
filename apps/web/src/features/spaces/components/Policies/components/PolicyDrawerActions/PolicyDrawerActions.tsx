import type { ReactElement, ReactNode } from 'react'
import Link, { type LinkProps } from 'next/link'
import { DrawerFooter } from '@safe-global/views/components/common/Drawer/components/DrawerFooter'
import { Button } from '@safe-global/views/components/ui/button'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Typography } from '@safe-global/views/components/ui/typography'

export type PolicyDrawerActionsProps = {
  actionLabel: string
  onClick?: () => void
  /** Renders the action as a link, so it can also open in a new tab. */
  href?: LinkProps['href']
  hint?: string
  /** What the action waits for, under the button, such as a check that is still running. */
  note?: string
  variant?: 'default' | 'secondary'
  disabled?: boolean
  /** A second action, under the button and its note. */
  children?: ReactNode
}

const PolicyDrawerActions = ({
  actionLabel,
  onClick,
  href,
  hint,
  note,
  variant = 'default',
  disabled = false,
  children,
}: PolicyDrawerActionsProps): ReactElement => (
  <DrawerFooter>
    <div className="flex flex-col gap-2">
      {hint && (
        <Typography variant="paragraph-mini" color="muted" align="center">
          {hint}
        </Typography>
      )}

      <Button
        variant={variant}
        className="w-full"
        onClick={onClick}
        disabled={disabled}
        render={href && !disabled ? <Link href={href} /> : undefined}
      >
        {actionLabel}
      </Button>

      {note && (
        <Typography variant="paragraph-mini" color="muted" align="center" role="status">
          {note}
        </Typography>
      )}

      {children}
    </div>
  </DrawerFooter>
)

export default PolicyDrawerActions

export const PolicyDrawerActionsSkeleton = (): ReactElement => (
  <DrawerFooter>
    <Skeleton className="h-9 w-full" data-testid="policy-drawer-actions-skeleton" />
  </DrawerFooter>
)
