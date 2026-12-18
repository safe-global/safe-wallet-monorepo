import { useState, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import { formatPercentage } from '@safe-global/utils/utils/formatters'
import { formatAmount } from '@safe-global/utils/utils/formatNumber'
import { upgradeCoinGeckoThumbToQuality } from '@safe-global/utils/utils/image'
import AssetLogo from '@safe-global/views/features/spaces/components/SpaceAssets/AssetLogo'
import {
  AssetHoldingRow,
  type AssetHolder,
  type AssetShare,
} from '@safe-global/views/features/spaces/components/SpaceAssets/AssetsRows'
import { FiatChange } from '@safe-global/views/components/balances/AssetsTable/FiatChange'
import FiatValue from '@/components/common/FiatValue'
import useChains from '@/hooks/useChains'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { toChainInfos } from '../../utils'
import { buildSafeHomeUrl } from '../../utils/safeHref'
import type { HoldingsRow, SafeShare } from './utils'

// Weights are shares of what is held, so they add up to 100% and a debt shows as a negative share
const positiveTotal = (values: number[]) => values.reduce((sum, value) => sum + Math.max(value, 0), 0)

const weightOf = (fiat: number, base: number) => {
  if (base <= 0) {
    return undefined
  }
  const share = formatPercentage(Math.abs(fiat) / base)
  return fiat < 0 && share !== formatPercentage(0) ? `-${share}` : share
}

const toShare = (ratio: number | undefined): AssetShare | undefined =>
  ratio === undefined ? undefined : { label: formatPercentage(ratio), ratio }

const safesLabel = (count: number) => `${count} ${count === 1 ? 'Safe' : 'Safes'}`

const subtitleOf = (row: HoldingsRow) =>
  [row.symbol, row.protocol, row.type === 'Token' ? undefined : row.type, safesLabel(row.safes.length)]
    .filter(Boolean)
    .join(' · ')

type HoldingsRowsProps = {
  rows: HoldingsRow[]
  /** Safe names by lowercased address */
  safeNames: Record<string, string>
  /** Rows the search kept for their Safes or networks, open until toggled */
  expandedRowIds?: Set<string>
}

/** A row per asset, summed across Safes and networks, that expands to the Safes and networks holding it */
const HoldingsRows = ({ rows, safeNames, expandedRowIds }: HoldingsRowsProps): ReactElement => {
  const { configs } = useChains()
  const spaceId = useUrlSpaceId()
  const router = useRouter()
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const base = positiveTotal(rows.map(({ fiat }) => fiat))

  const isExpanded = (row: HoldingsRow) => toggled[row.id] ?? !!expandedRowIds?.has(row.id)

  const hrefOf = (share: SafeShare) => {
    const shortName = share.chainIds
      .map((chainId) => configs.find((chain) => chain.chainId === chainId)?.shortName)
      .find(Boolean)
    return buildSafeHomeUrl(shortName, share.safeAddress, spaceId)
  }

  const holdersOf = (row: HoldingsRow): AssetHolder[] =>
    row.safes.map((share) => ({
      address: share.safeAddress,
      name: safeNames[share.safeAddress.toLowerCase()],
      href: hrefOf(share),
      chains: toChainInfos(share.chainIds, configs),
      balance: `${formatAmount(share.amount)} ${row.symbol}`,
      share: toShare(share.share),
      value: <FiatValue value={share.fiat} precise />,
      networks: share.networks.map((network) => ({
        chain: toChainInfos([network.chainId], configs)[0],
        balance: `${formatAmount(network.amount)} ${row.symbol}`,
        share: toShare(network.share),
        value: <FiatValue value={network.fiat} precise />,
      })),
    }))

  return (
    <>
      {rows.map((row) => (
        <AssetHoldingRow
          key={row.id}
          logo={<AssetLogo src={upgradeCoinGeckoThumbToQuality(row.logoUri, 'small')} />}
          title={row.name}
          subtitle={subtitleOf(row)}
          symbol={row.symbol}
          chains={toChainInfos(row.chainIds, configs)}
          price={<FiatValue value={row.price ?? null} precise />}
          balance={`${formatAmount(row.amount)} ${row.symbol}`}
          weight={weightOf(row.fiat, base)}
          value={<FiatValue value={row.fiat} precise />}
          change={row.change === undefined ? undefined : <FiatChange change={String(row.change)} inline />}
          holders={holdersOf(row)}
          expanded={isExpanded(row)}
          onToggle={() => setToggled((current) => ({ ...current, [row.id]: !isExpanded(row) }))}
          onOpenHolder={(holder) => holder.href && router.push(holder.href)}
        />
      ))}
    </>
  )
}

export default HoldingsRows
