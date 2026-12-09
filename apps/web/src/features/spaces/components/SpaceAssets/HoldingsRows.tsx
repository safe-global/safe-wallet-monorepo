import type { ReactElement } from 'react'
import { formatPercentage, shortenAddress } from '@safe-global/utils/utils/formatters'
import { formatAmount, formatCurrency } from '@safe-global/utils/utils/formatNumber'
import AssetLogo from '@safe-global/views/features/spaces/components/SpaceAssets/AssetLogo'
import { AssetHoldingRow } from '@safe-global/views/features/spaces/components/SpaceAssets/AssetsRows'
import SignersList from '@safe-global/views/features/spaces/components/SpaceQueue/SignersList'
import { FiatChange } from '@safe-global/views/components/balances/AssetsTable/FiatChange'
import FiatValue from '@/components/common/FiatValue'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import useChains from '@/hooks/useChains'
import { useAppSelector } from '@/store'
import { selectCurrency } from '@/store/settingsSlice'
import { toChainInfos } from '../../utils'
import type { HoldingsRow } from './utils'

// Weights are shares of what is held, so they add up to 100% and a debt shows as a negative share
const positiveTotal = (values: number[]) => values.reduce((sum, value) => sum + Math.max(value, 0), 0)

const weightOf = (fiat: number, base: number) => {
  if (base <= 0) return undefined
  const share = formatPercentage(Math.abs(fiat) / base)
  return fiat < 0 && share !== formatPercentage(0) ? `-${share}` : share
}

const holdersLabel = (row: HoldingsRow) =>
  `Held by ${row.safes.length} Safe ${row.safes.length === 1 ? 'account' : 'accounts'}`

/** A row per asset, summed across Safes and networks, with the Safes holding it on hover */
const HoldingsRows = ({ rows }: { rows: HoldingsRow[] }): ReactElement => {
  const { configs } = useChains()
  const currency = useAppSelector(selectCurrency)
  const getName = useSafeNameResolver()
  const base = positiveTotal(rows.map(({ fiat }) => fiat))

  const subtitleOf = (row: HoldingsRow) =>
    [row.symbol, row.protocol, row.type === 'Token' ? undefined : row.type].filter(Boolean).join(' · ')

  const ownersOf = (row: HoldingsRow) => (
    <SignersList
      header={holdersLabel(row)}
      isLoading={false}
      hideStatus
      signers={row.safes.map((share) => ({
        address: share.safeAddress,
        signed: true,
        name: [
          getName(share.safeAddress, share.chainIds[0]) || shortenAddress(share.safeAddress),
          `${formatAmount(share.amount)} ${row.symbol}`,
          formatCurrency(share.fiat, currency),
        ].join(' · '),
      }))}
    />
  )

  return (
    <>
      {rows.map((row) => (
        <AssetHoldingRow
          key={row.id}
          logo={<AssetLogo src={row.logoUri} label={row.symbol} />}
          title={row.name}
          subtitle={subtitleOf(row)}
          chains={toChainInfos(row.chainIds, configs)}
          price={<FiatValue value={row.price ?? null} precise />}
          balance={`${formatAmount(row.amount)} ${row.symbol}`}
          weight={weightOf(row.fiat, base)}
          value={<FiatValue value={row.fiat} precise />}
          change={row.change === undefined ? undefined : <FiatChange change={String(row.change)} inline />}
          owners={ownersOf(row)}
          ownersLabel={`${row.name}: held by ${row.safes.length} Safe ${row.safes.length === 1 ? 'account' : 'accounts'}`}
        />
      ))}
    </>
  )
}

export default HoldingsRows
