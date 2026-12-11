import { useState, type ReactElement } from 'react'

import {
  ReportsByPeriodPage,
  type ReportGroupBy,
  type ReportNetworkGroupLine,
  type ReportsByPeriodPageProps,
} from '@safe-global/views/features/spaces/components/Reports/ReportsByPeriod/ReportsByPeriodPage'
import type {
  ReportAssetLine,
  ReportChange,
  ReportRow,
  ReportSafeLine,
} from '@safe-global/views/features/spaces/components/Reports/types'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'

// What the report's statement knows and its asset lines do not: where each asset sits and who holds it
const ASSET_CHAIN_IDS: Record<string, string[]> = {
  'USDC|token': ['1', '42161', '8453', '10'],
  'ETH|token': ['1'],
  'USDC|Aave V3': ['1'],
  'WBTC|token': ['1'],
  'USDT|Aave V3': ['1'],
}
const ASSET_HOLDERS: Record<string, string[]> = {
  'USDC|token': ['Treasury main', 'Payroll', 'Grants'],
  'ETH|token': ['Treasury main', 'Revenue inflows'],
  'USDC|Aave V3': ['Treasury main'],
  'WBTC|token': ['Treasury main'],
  'USDT|Aave V3': ['Treasury main'],
}

const rise = (amount: string, percent: string): ReportChange => ({
  amount: `+${amount}`,
  percent: `+${percent}`,
  tone: 'up',
})

// The report's lines by network, in the order of the API. They add up to the sample total.
const NETWORK_SHARES: Record<string, Omit<ReportNetworkGroupLine, 'id' | 'network'>> = {
  '1': {
    safeAccounts: '2 Safe accounts',
    change: rise('$386,312.40', '2.8%'),
    balance: '$14,142,245.43',
    balanceCopyValue: '14142245.43',
  },
  '42161': {
    safeAccounts: '1 Safe account',
    change: rise('$13,827.82', '3.8%'),
    balance: '$382,085.15',
    balanceCopyValue: '382085.15',
  },
  '8453': {
    safeAccounts: '2 Safe accounts',
    change: rise('$38,071.96', '1.3%'),
    balance: '$2,988,292.37',
    balanceCopyValue: '2988292.37',
  },
  '10': {
    safeAccounts: '1 Safe account',
    change: { amount: 'No change', tone: 'muted' },
    balance: '$1,045,923.55',
    balanceCopyValue: '1045923.55',
  },
}

const matches = (query: string, ...texts: Array<string | undefined>): boolean => {
  const needle = query.trim().toLowerCase()
  return !needle || texts.some((text) => text?.toLowerCase().includes(needle))
}

const isAmong = (selected: string[], values: string[] | undefined): boolean =>
  selected.length === 0 || !values || values.some((value) => selected.includes(value))

/** With a network filter on, a Safe account on several networks becomes one line per chosen network. */
const onNetworks = (line: ReportSafeLine, chainIds: string[]): ReportSafeLine[] => {
  if (chainIds.length === 0) return [line]
  if (line.networkLines.length === 0) return isAmong(chainIds, [line.networks[0]?.chainId]) ? [line] : []
  return line.networkLines
    .filter((networkLine) => chainIds.includes(networkLine.network.chainId))
    .map((networkLine) => ({
      ...line,
      id: networkLine.id,
      networks: [networkLine.network],
      networkLabel: networkLine.network.chainName,
      change: networkLine.change,
      balance: networkLine.balance,
      balanceCopyValue: networkLine.balanceCopyValue,
      safeHref: networkLine.safeHref,
      networkLines: [],
    }))
}

const amountOf = (lines: ReportSafeLine[]): number =>
  lines.reduce((sum, line) => sum + Number(line.balanceCopyValue), 0)

const changeOf = (amount: number, previous: number, money: Intl.NumberFormat): ReportChange => {
  const delta = amount - previous
  if (delta === 0 || previous === 0) return { amount: 'No change', tone: 'muted' }
  const sign = delta > 0 ? '+' : '−'
  return {
    amount: `${sign}${money.format(Math.abs(delta))}`,
    percent: `${sign}${Math.abs((delta / previous) * 100).toFixed(1)}%`,
    tone: delta > 0 ? 'up' : 'down',
  }
}

/** Sample figures: a month keeps the share of its total that the lines left by the filters have in its breakdown. */
const filteredMonths = (rows: ReportRow[], keep: (lines: ReportSafeLine[]) => ReportSafeLine[]): ReportRow[] => {
  const months = rows.map((row) => {
    const kept = keep(row.bySafeAccount)
    const share = amountOf(kept) / (amountOf(row.bySafeAccount) || 1)
    return {
      row,
      safeAccounts: new Set(kept.map((line) => line.name)).size,
      amount: Number(row.totalCopyValue) * share,
    }
  })
  return months.flatMap(({ row, safeAccounts, amount }, index) => {
    if (safeAccounts === 0) return []
    const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: row.currency })
    const previous = months[index + 1]
    return [
      {
        ...row,
        safeAccounts: String(safeAccounts),
        change: previous && row.change.percent ? changeOf(amount, previous.amount, money) : row.change,
        total: money.format(amount),
        totalCopyValue: amount.toFixed(2),
      },
    ]
  })
}

const networksOf = (lines: ReportSafeLine[]): ChainInfo[] => [
  ...new Map(lines.flatMap((line) => line.networks).map((network) => [network.chainId, network])).values(),
]

export type ReportsByPeriodDemoProps = Pick<
  ReportsByPeriodPageProps,
  | 'currency'
  | 'canChangeCurrency'
  | 'total'
  | 'totalCopyValue'
  | 'chart'
  | 'rows'
  | 'selectedRowId'
  | 'groupBy'
  | 'openSafeLineIds'
  | 'query'
  | 'isExporting'
  | 'isBreakdownLoading'
  | 'hasLockedMonthEnds'
  | 'onChangeCurrency'
  | 'onCopy'
  | 'onExport'
> & {
  /** Addresses of the Safe accounts the filter starts on */
  safeAddresses: string[]
  /** Networks the filter starts on */
  chainIds: string[]
}

/** Stands in for the app: keeps the grouping, the period, the search and the filters, and hands the view the lines left. */
export const ReportsByPeriodDemo = (props: ReportsByPeriodDemoProps): ReactElement => {
  const [selectedRowId, setSelectedRowId] = useState(props.selectedRowId)
  const [groupBy, setGroupBy] = useState<ReportGroupBy>(props.groupBy)
  const [openSafeLineIds, setOpenSafeLineIds] = useState(props.openSafeLineIds)
  const [query, setQuery] = useState(props.query)
  const [safeAddresses, setSafeAddresses] = useState(props.safeAddresses)
  const [chainIds, setChainIds] = useState(props.chainIds)

  const selected: ReportRow = props.rows.find((row) => row.id === selectedRowId) ?? props.rows[0]
  const safeLines = selected.bySafeAccount
  const chosenSafes = safeLines.filter((line) => line.fullAddress && safeAddresses.includes(line.fullAddress))
  const chosenNames = chosenSafes.map((line) => line.name)
  const networks = networksOf(safeLines)

  const filtered = (lines: ReportSafeLine[]): ReportSafeLine[] =>
    lines
      .filter((line) => isAmong(safeAddresses, line.fullAddress ? [line.fullAddress] : []))
      .flatMap((line) => onNetworks(line, chainIds))

  const bySafeAccount = filtered(safeLines).filter((line) => matches(query, line.name, line.address, line.fullAddress))

  const byAsset: ReportAssetLine[] = selected.byAsset.filter(
    (line) =>
      isAmong(chainIds, ASSET_CHAIN_IDS[line.id]) &&
      isAmong(chosenNames, ASSET_HOLDERS[line.id]) &&
      matches(query, line.symbol, line.kind, line.network),
  )

  const byNetwork: ReportNetworkGroupLine[] = networksOf(
    safeLines.filter((line) => isAmong(safeAddresses, line.fullAddress ? [line.fullAddress] : [])),
  )
    .filter((network) => isAmong(chainIds, [network.chainId]) && matches(query, network.chainName))
    .flatMap((network) => {
      const share = NETWORK_SHARES[network.chainId]
      return share ? [{ id: network.chainId, network, ...share }] : []
    })

  const hasFilters = safeAddresses.length > 0 || chainIds.length > 0
  const byMonth = (hasFilters ? filteredMonths(props.rows, filtered) : props.rows).filter((row) =>
    matches(query, row.label),
  )

  const toggle = (value: string) => (current: string[]) =>
    current.includes(value) ? current.filter((item) => item !== value) : [...current, value]

  return (
    <ReportsByPeriodPage
      {...props}
      selectedRowId={selected.id}
      groupBy={groupBy}
      openSafeLineIds={openSafeLineIds}
      query={query}
      bySafeAccount={bySafeAccount}
      byMonth={byMonth}
      byAsset={byAsset}
      byNetwork={byNetwork}
      isFiltered={query.trim() !== '' || hasFilters}
      filters={{
        safe: {
          note: 'In the order of the report',
          options: safeLines.flatMap((line) =>
            line.fullAddress
              ? [
                  {
                    safeAddress: line.fullAddress,
                    name: line.name,
                    count: line.networks.length,
                    checked: safeAddresses.includes(line.fullAddress),
                  },
                ]
              : [],
          ),
          onToggle: (safeAddress) => setSafeAddresses(toggle(safeAddress)),
        },
        network: {
          options: networks.map((network) => ({
            chainId: network.chainId,
            name: network.chainName,
            logoUri: network.chainLogoUri,
            count: safeLines.filter((line) => line.networks.some(({ chainId }) => chainId === network.chainId)).length,
            checked: chainIds.includes(network.chainId),
          })),
          onToggle: (chainId) => setChainIds(toggle(chainId)),
        },
        chips: {
          safes: chosenSafes.map((line) => ({ safeAddress: line.fullAddress ?? '', name: line.name })),
          networkNames: networks.filter(({ chainId }) => chainIds.includes(chainId)).map(({ chainName }) => chainName),
        },
        onRemove: (filter) => (filter === 'safes' ? setSafeAddresses([]) : setChainIds([])),
        onClear: () => {
          setSafeAddresses([])
          setChainIds([])
        },
      }}
      onSelectRow={setSelectedRowId}
      onOpenMonth={(id) => {
        setSelectedRowId(id)
        setGroupBy('safeAccount')
        setQuery('')
      }}
      onGroupByChange={setGroupBy}
      onToggleSafeLine={(id) => setOpenSafeLineIds(toggle(id))}
      onQueryChange={setQuery}
    />
  )
}
