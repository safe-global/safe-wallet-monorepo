import type { ReactElement, ReactNode } from 'react'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { TableCell, TableRow } from '@safe-global/views/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import ChainLogos from '@safe-global/views/features/spaces/components/AddressBookV2/ChainLogos'
import { QUEUE_TOOLTIP_DELAY } from '@safe-global/views/features/spaces/components/SpaceQueue/tooltip'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'
import { ASSETS_COLUMNS } from './columns'

const Label = ({ logo, title, subtitle }: { logo: ReactNode; title: string; subtitle?: string }) => (
  <span className="flex min-w-0 items-center gap-3">
    <span className="flex shrink-0">{logo}</span>
    <span className="flex min-w-0 flex-col text-left">
      <span className="truncate font-medium text-foreground">{title}</span>
      {subtitle && <span className="truncate text-xs font-normal text-muted-foreground">{subtitle}</span>}
    </span>
  </span>
)

/** The networks holding an asset: their logos, and the name when there is only one */
const Networks = ({ chains }: { chains: ChainInfo[] }) =>
  chains.length === 0 ? null : (
    <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
      <ChainLogos chains={chains} size="sm" />
      <span className="truncate">{chains.length === 1 ? chains[0].chainName : `${chains.length} networks`}</span>
    </span>
  )

type AssetHoldingRowProps = {
  logo: ReactNode
  title: string
  subtitle?: string
  chains: ChainInfo[]
  price: ReactNode
  balance: string
  /** Share of the assets or positions held */
  weight?: string
  value: ReactNode
  /** The 24h change, under the value as on the Safe's Assets page */
  change?: ReactNode
  /** Opens on the asset, as the queue's signers do on the status: here, the Safe accounts holding it */
  owners?: ReactNode
  ownersLabel?: string
}

/** One asset, summed across the Safes and networks holding it */
export const AssetHoldingRow = ({
  logo,
  title,
  subtitle,
  chains,
  price,
  balance,
  weight,
  value,
  change,
  owners,
  ownersLabel,
}: AssetHoldingRowProps): ReactElement => (
  <TableRow data-testid="space-assets-row">
    <TableCell data-pin="start">
      {owners ? (
        // Not hoverable, as in the queue: nothing in it to click, and it would sit over the next row
        <Tooltip delay={QUEUE_TOOLTIP_DELAY} disableHoverablePopup>
          <TooltipTrigger
            aria-label={ownersLabel}
            className="flex max-w-full rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Label logo={logo} title={title} subtitle={subtitle} />
          </TooltipTrigger>
          <TooltipContent className="max-w-xs whitespace-normal">{owners}</TooltipContent>
        </Tooltip>
      ) : (
        <Label logo={logo} title={title} subtitle={subtitle} />
      )}
    </TableCell>
    <TableCell>
      <Networks chains={chains} />
    </TableCell>
    <TableCell className="text-right tabular-nums text-muted-foreground">{price}</TableCell>
    <TableCell className="text-right tabular-nums text-muted-foreground">
      <span className="block truncate">{balance}</span>
    </TableCell>
    <TableCell className="text-right tabular-nums text-muted-foreground">{weight}</TableCell>
    <TableCell className="text-right font-medium tabular-nums">
      <div>{value}</div>
      {change && <div className="text-sm font-normal">{change}</div>}
    </TableCell>
  </TableRow>
)

/** A row across the table for what isn't a holding: networks still loading, or no assets */
export const AssetsNoteRow = ({ children, isLoading }: { children: string; isLoading?: boolean }): ReactElement => (
  <TableRow data-no-hover>
    <TableCell colSpan={ASSETS_COLUMNS.length} className="text-sm text-muted-foreground">
      <span className="flex min-h-9 items-center gap-3">
        {isLoading && <Skeleton className="h-4 w-24" />}
        {children}
      </span>
    </TableCell>
  </TableRow>
)
