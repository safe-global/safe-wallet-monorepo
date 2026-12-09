import { useId, type ReactElement, type ReactNode } from 'react'
import NextLink from 'next/link'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { TableCell, TableRow } from '@safe-global/views/components/ui/table'
import ChainLogos, { ChainLogo } from '@safe-global/views/features/spaces/components/AddressBookV2/ChainLogos'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'
import { cn } from '@safe-global/views/utils/cn'
import { ASSETS_COLUMNS } from './columns'

const Label = ({ logo, title, subtitle }: { logo: ReactNode; title: string; subtitle?: string }) => (
  <span className="flex min-w-0 items-center gap-3">
    <span className="flex shrink-0">{logo}</span>
    <span className="flex min-w-0 flex-col text-left">
      <span className="truncate font-bold text-foreground">{title}</span>
      {subtitle && <span className="truncate text-xs font-normal text-muted-foreground">{subtitle}</span>}
    </span>
  </span>
)

/** The networks holding an asset: their logos, and the name when there is only one */
const Networks = ({ chains }: { chains: ChainInfo[] }) =>
  chains.length === 0 ? null : (
    <span className="flex min-w-0 items-center gap-2">
      <ChainLogos chains={chains} size="sm" />
      <span className="truncate">{chains.length === 1 ? chains[0].chainName : `${chains.length} networks`}</span>
    </span>
  )

/** A part of a whole, as a percentage and a bar */
export type AssetShare = { label: string; ratio: number }

const Share = ({ share, symbol }: { share?: AssetShare; symbol: string }) =>
  share ? (
    <span className="flex items-center justify-end gap-2" title={`Share of ${symbol} across the Space`}>
      <span aria-hidden="true" className="h-1 w-8 shrink-0 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-foreground"
          style={{ width: `${Math.min(Math.max(share.ratio, 0), 1) * 100}%` }}
        />
      </span>
      {share.label}
    </span>
  ) : null

export type AssetHolderNetwork = {
  chain: ChainInfo
  balance: string
  share?: AssetShare
  value: ReactNode
}

/** One Safe holding an asset, across its networks */
export type AssetHolder = {
  address: string
  name?: string
  /** Opens the Safe */
  href?: string
  chains: ChainInfo[]
  balance: string
  share?: AssetShare
  value: ReactNode
  /** Listed under the Safe when it holds the asset on more than one network */
  networks: AssetHolderNetwork[]
}

const AMOUNT_CELL = 'text-right tabular-nums'

const HolderRow = ({ holder, symbol }: { holder: AssetHolder; symbol: string }) => {
  const name = holder.name || shortenAddress(holder.address)

  return (
    <>
      <TableRow data-testid="space-assets-holder">
        <TableCell data-pin="start">
          <span className="flex min-w-0 items-center gap-3 pl-7">
            <span className="flex shrink-0">
              <Identicon address={holder.address} size={24} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="flex min-w-0 items-center gap-1">
                <span className="truncate font-bold">{name}</span>
                {holder.href && (
                  <NextLink
                    href={holder.href}
                    aria-label={`Open ${name}`}
                    onClick={(event) => event.stopPropagation()}
                    className="flex shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  </NextLink>
                )}
              </span>
              {holder.name && (
                <span className="truncate text-xs text-muted-foreground">{shortenAddress(holder.address)}</span>
              )}
            </span>
          </span>
        </TableCell>
        <TableCell>
          <Networks chains={holder.chains} />
        </TableCell>
        <TableCell />
        <TableCell className={AMOUNT_CELL}>
          <span className="block truncate">{holder.balance}</span>
        </TableCell>
        <TableCell className={AMOUNT_CELL}>
          <Share share={holder.share} symbol={symbol} />
        </TableCell>
        <TableCell className={AMOUNT_CELL}>{holder.value}</TableCell>
      </TableRow>

      {holder.networks.length > 1 &&
        holder.networks.map((network) => (
          <TableRow key={network.chain.chainId} data-testid="space-assets-holder-network">
            <TableCell data-pin="start">
              <span className="flex min-w-0 items-center gap-2 pl-[4.25rem]">
                <ChainLogo chain={network.chain} size="sm" />
                <span className="truncate">{network.chain.chainName}</span>
              </span>
            </TableCell>
            <TableCell />
            <TableCell />
            <TableCell className={AMOUNT_CELL}>
              <span className="block truncate">{network.balance}</span>
            </TableCell>
            <TableCell className={AMOUNT_CELL}>
              <Share share={network.share} symbol={symbol} />
            </TableCell>
            <TableCell className={AMOUNT_CELL}>{network.value}</TableCell>
          </TableRow>
        ))}
    </>
  )
}

type AssetHoldingRowProps = {
  logo: ReactNode
  title: string
  subtitle?: string
  symbol: string
  chains: ChainInfo[]
  price: ReactNode
  balance: string
  /** Share of the assets or positions held */
  weight?: string
  value: ReactNode
  /** The 24h change, under the value as on the Safe's Assets page */
  change?: ReactNode
  /** The Safes holding it, highest balance first; without them the row doesn't expand */
  holders?: AssetHolder[]
  expanded?: boolean
  onToggle?: () => void
}

/** One asset, summed across the Safes and networks holding it, that expands to list those Safes */
export const AssetHoldingRow = ({
  logo,
  title,
  subtitle,
  symbol,
  chains,
  price,
  balance,
  weight,
  value,
  change,
  holders,
  expanded = false,
  onToggle,
}: AssetHoldingRowProps): ReactElement => {
  const panelId = useId()
  const label = <Label logo={logo} title={title} subtitle={subtitle} />
  const isExpandable = !!holders && holders.length > 0

  return (
    <>
      <TableRow
        data-testid="space-assets-row"
        data-state={isExpandable ? (expanded ? 'open' : 'closed') : undefined}
        onClick={isExpandable ? onToggle : undefined}
        className={cn(isExpandable && 'cursor-pointer')}
      >
        <TableCell data-pin="start">
          {isExpandable ? (
            // The row toggles on a click too; the button gives it a keyboard and a screen reader entry
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={expanded ? panelId : undefined}
              className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-sm text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ChevronRight
                aria-hidden="true"
                className={cn('size-4 shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-90')}
              />
              {label}
            </button>
          ) : (
            label
          )}
        </TableCell>
        <TableCell>
          <Networks chains={chains} />
        </TableCell>
        <TableCell className={AMOUNT_CELL}>{price}</TableCell>
        <TableCell className={AMOUNT_CELL}>
          <span className="block truncate">{balance}</span>
        </TableCell>
        <TableCell className={AMOUNT_CELL}>{weight}</TableCell>
        <TableCell className={cn(AMOUNT_CELL, 'font-medium')}>
          <div>{value}</div>
          {change && <div className="text-sm font-normal">{change}</div>}
        </TableCell>
      </TableRow>

      {isExpandable && expanded && (
        <>
          <TableRow id={panelId} data-no-hover>
            <TableCell colSpan={ASSETS_COLUMNS.length} className="pt-1 pb-0 text-xs text-muted-foreground">
              <span className="pl-7">{`Held in ${holders.length} ${holders.length === 1 ? 'Safe' : 'Safes'}`}</span>
            </TableCell>
          </TableRow>
          {holders.map((holder) => (
            <HolderRow key={holder.address} holder={holder} symbol={symbol} />
          ))}
        </>
      )}
    </>
  )
}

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
