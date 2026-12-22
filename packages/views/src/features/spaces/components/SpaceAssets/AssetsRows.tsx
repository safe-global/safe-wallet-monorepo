import type { MouseEvent, ReactElement, ReactNode } from 'react'
import NextLink from 'next/link'
import { ChevronRight } from 'lucide-react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import TruncatedText from '@safe-global/views/components/common/AccountRow/TruncatedText'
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
    <span className="flex min-w-0 items-center justify-end gap-2" title={`Share of the ${symbol} shown`}>
      <span aria-hidden="true" className="h-1 w-8 shrink-0 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-foreground"
          style={{ width: `${Math.min(Math.max(share.ratio, 0), 1) * 100}%` }}
        />
      </span>
      <span className="shrink-0">{share.label}</span>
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

type HolderRowProps = {
  holder: AssetHolder
  symbol: string
  /** Opens the Safe on a click anywhere on its row, as on the Safe accounts page */
  onOpen?: (holder: AssetHolder) => void
  /** The last row of the open asset draws the divider under the group */
  isLast: boolean
}

const HolderName = ({ holder }: { holder: AssetHolder }) => {
  const nameText = (
    <TruncatedText
      variant="paragraph-small"
      className="block min-w-0 font-bold"
      data-testid="space-assets-holder-name"
      text={holder.name || shortenAddress(holder.address)}
      fullText={holder.name ? undefined : holder.address}
    />
  )

  return (
    <span className="flex min-w-0 flex-col">
      {holder.href ? (
        <NextLink
          href={holder.href}
          data-testid="space-assets-holder-link"
          className="min-w-0 rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {nameText}
        </NextLink>
      ) : (
        nameText
      )}
      {holder.name && <span className="truncate text-xs text-muted-foreground">{shortenAddress(holder.address)}</span>}
    </span>
  )
}

const HolderNetworkRow = ({
  network,
  symbol,
  hasDivider,
}: {
  network: AssetHolderNetwork
  symbol: string
  hasDivider: boolean
}) => (
  <TableRow
    data-testid="space-assets-holder-network"
    data-no-divider={hasDivider ? undefined : ''}
    data-no-hover
    className="text-muted-foreground"
  >
    <TableCell data-pin="start">
      <span className="flex min-w-0 items-center gap-2 pl-[6.5rem]">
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
)

const HolderRow = ({ holder, symbol, onOpen, isLast }: HolderRowProps) => {
  const hasNetworks = holder.networks.length > 1
  const isNavigable = !!holder.href && !!onOpen

  // The name is the real link, for the keyboard and modifier-clicks; a click on it is left to it
  const onRowClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('a, button')) {
      return
    }
    onOpen?.(holder)
  }

  return (
    <>
      <TableRow
        data-testid="space-assets-holder"
        data-no-divider={hasNetworks || !isLast ? '' : undefined}
        onClick={isNavigable ? onRowClick : undefined}
        className={cn(isNavigable && 'cursor-pointer')}
      >
        <TableCell data-pin="start">
          <span className="flex min-w-0 items-center gap-3 pl-[4.25rem]">
            <span className="flex shrink-0">
              <Identicon address={holder.address} size={24} />
            </span>
            <HolderName holder={holder} />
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

      {hasNetworks &&
        holder.networks.map((network, index) => (
          <HolderNetworkRow
            key={network.chain.chainId}
            network={network}
            symbol={symbol}
            hasDivider={isLast && index === holder.networks.length - 1}
          />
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
  onOpenHolder?: (holder: AssetHolder) => void
}

const AssetLabel = ({
  label,
  isExpandable,
  expanded,
}: {
  label: ReactNode
  isExpandable: boolean
  expanded: boolean
}) =>
  isExpandable ? (
    // The row toggles on a click too; the button gives it a keyboard and a screen reader entry
    <button
      type="button"
      aria-expanded={expanded}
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
  )

const toggleRowProps = (isExpandable: boolean, expanded: boolean, onToggle?: () => void) =>
  isExpandable
    ? {
        'data-state': expanded ? 'open' : 'closed',
        'data-no-divider': expanded ? '' : undefined,
        onClick: onToggle,
        className: 'cursor-pointer',
      }
    : {}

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
  holders = [],
  expanded = false,
  onToggle,
  onOpenHolder,
}: AssetHoldingRowProps): ReactElement => {
  const isExpandable = holders.length > 0

  return (
    <>
      <TableRow data-testid="space-assets-row" {...toggleRowProps(isExpandable, expanded, onToggle)}>
        <TableCell data-pin="start">
          <AssetLabel
            label={<Label logo={logo} title={title} subtitle={subtitle} />}
            isExpandable={isExpandable}
            expanded={expanded}
          />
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

      {expanded &&
        holders.map((holder, index) => (
          <HolderRow
            key={holder.address}
            holder={holder}
            symbol={symbol}
            onOpen={onOpenHolder}
            isLast={index === holders.length - 1}
          />
        ))}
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
