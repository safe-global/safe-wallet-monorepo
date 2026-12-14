import { Children, Fragment, type ReactElement, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { DrawerSection } from '@safe-global/views/components/common/Drawer/components/DrawerSection'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'

type PanelSectionProps = {
  title: ReactNode
  rightNode?: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

export const LEADING_GRID = 'grid grid-cols-[4rem_minmax(0,1fr)] gap-3'

/** A collapsible drawer section whose rows sit in one rounded card, divided by hairlines */
export const PanelSection = ({ children, ...section }: PanelSectionProps): ReactElement => (
  <DrawerSection collapsible {...section}>
    <div className="flex w-full flex-col overflow-hidden rounded-lg bg-card">
      {Children.toArray(children).map((row, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <div className="px-2">
              <Separator className="bg-border/60" />
            </div>
          )}
          <div className="p-3">{row}</div>
        </Fragment>
      ))}
    </div>
  </DrawerSection>
)

/**
 * Label on the left, value on the right. `stacked` aligns the label with the first line of a value that wraps.
 * `leading` reads left to right: a fixed-width label, then the value right after it.
 */
export const PanelRow = ({
  label,
  stacked = false,
  leading = false,
  children,
}: {
  label: ReactNode
  stacked?: boolean
  leading?: boolean
  children: ReactNode
}): ReactElement =>
  leading ? (
    <div className={cn('min-h-8', LEADING_GRID, stacked ? 'items-start' : 'items-center')}>
      <Typography variant="paragraph-small" className={cn('text-muted-foreground', stacked && 'flex h-6 items-center')}>
        {label}
      </Typography>
      {/* Values align to the end by default: flip them to the start */}
      <Typography as="div" variant="paragraph-small" className="min-w-0 text-left [&_.justify-end]:justify-start">
        {children}
      </Typography>
    </div>
  ) : (
    <div className={cn('flex min-h-8 justify-between gap-2', stacked ? 'items-start' : 'items-center')}>
      <Typography variant="paragraph-small-medium" className={cn('shrink-0', stacked && 'flex h-6 items-center')}>
        {label}
      </Typography>
      <Typography as="div" variant="paragraph-small" className="min-w-0 text-right">
        {children}
      </Typography>
    </div>
  )

/** A whole row that opens something else, such as an earlier or a conflicting transaction */
export const PanelLinkRow = ({ onClick, children }: { onClick: () => void; children: ReactNode }): ReactElement => (
  <button
    type="button"
    onClick={onClick}
    className="group/row -m-3 flex w-[calc(100%+1.5rem)] cursor-pointer items-center gap-3 p-3 text-left transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
  >
    {children}
    <ChevronRight
      aria-hidden
      className="size-4 shrink-0 text-muted-foreground transition-colors group-hover/row:text-foreground"
    />
  </button>
)
