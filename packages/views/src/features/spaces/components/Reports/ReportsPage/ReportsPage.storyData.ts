import type { ChainInfo } from '@safe-global/views/features/spaces/types'

import { toReportChart } from '@safe-global/views/features/spaces/components/Reports/BalanceLineChart/chartGeometry'
import type {
  BalanceStatement,
  ReportAssetLine,
  ReportChange,
  ReportChart,
  ReportRow,
  ReportSafeLine,
} from '@safe-global/views/features/spaces/components/Reports/types'

const chain = (chainId: string, chainName: string): ChainInfo => ({
  chainId,
  chainName,
  shortName: chainName.toLowerCase(),
  chainLogoUri: `mock-assets/safe-transaction-assets.safe.global/chains/${chainId}/chain_logo.webp`,
})

const ETHEREUM = chain('1', 'Ethereum')
const ARBITRUM = chain('42161', 'Arbitrum')
const BASE = chain('8453', 'Base')
const OPTIMISM = chain('10', 'Optimism')

const DASH: ReportChange = { amount: '—', tone: 'muted' }
const NO_CHANGE: ReportChange = { amount: 'No change', tone: 'muted' }
const up = (amount: string, percent: string): ReportChange => ({
  amount: `+${amount}`,
  percent: `+${percent}`,
  tone: 'up',
})
const down = (amount: string, percent: string): ReportChange => ({
  amount: `−${amount}`,
  percent: `−${percent}`,
  tone: 'down',
})

export const NOVEMBER = '2026-11'

const TREASURY = '0x7443000000000000000000000000000000005289'
const REVENUE = '0x9f1C00000000000000000000000000000000A7b2'
const PAYROLL = '0x31AA0000000000000000000000000000000004d9'
const GRANTS = '0xc0De000000000000000000000000000000006e11'
const OLD_TREASURY = '0xbeEF0000000000000000000000000000000071c3'

const safeHref = (network: ChainInfo, address: string): string => `/home?safe=${network.shortName}:${address}`

const treasuryLine = (rowId: string): ReportSafeLine => ({
  id: `${rowId}|0x7443`,
  name: 'Treasury main',
  address: '0x7443...5289',
  fullAddress: TREASURY,
  networks: [ETHEREUM, ARBITRUM],
  networkLabel: '2 networks',
  change: up('$301,840.22', '2.6%'),
  balance: '$11,904,220.18',
  balanceCopyValue: '11904220.18',
  isUnavailable: false,
  isPartial: false,
  isRemoved: false,
  networkLines: [
    {
      id: `${rowId}|0x7443|1`,
      network: ETHEREUM,
      change: up('$288,012.40', '2.6%'),
      balance: '$11,522,135.03',
      balanceCopyValue: '11522135.03',
      safeHref: safeHref(ETHEREUM, TREASURY),
    },
    {
      id: `${rowId}|0x7443|42161`,
      network: ARBITRUM,
      change: up('$13,827.82', '3.8%'),
      balance: '$382,085.15',
      balanceCopyValue: '382085.15',
      safeHref: safeHref(ARBITRUM, TREASURY),
    },
  ],
})

const safeLines = (rowId: string, unavailableName?: string): ReportSafeLine[] => [
  treasuryLine(rowId),
  {
    id: `${rowId}|0x9f1c`,
    name: 'Revenue inflows',
    address: '0x9f1C...A7b2',
    fullAddress: REVENUE,
    networks: [ETHEREUM, BASE],
    networkLabel: '2 networks',
    change: unavailableName === 'Revenue inflows' ? DASH : up('$140,915.03', '4.2%'),
    balance: '$3,488,402.77',
    balanceCopyValue: '3488402.77',
    isUnavailable: unavailableName === 'Revenue inflows',
    isPartial: false,
    isRemoved: false,
    networkLines:
      unavailableName === 'Revenue inflows'
        ? []
        : [
            {
              id: `${rowId}|0x9f1c|1`,
              network: ETHEREUM,
              change: up('$98,300.00', '3.9%'),
              balance: '$2,620,110.40',
              balanceCopyValue: '2620110.40',
              safeHref: safeHref(ETHEREUM, REVENUE),
            },
            {
              id: `${rowId}|0x9f1c|8453`,
              network: BASE,
              change: up('$42,615.03', '5.2%'),
              balance: '$868,292.37',
              balanceCopyValue: '868292.37',
              safeHref: safeHref(BASE, REVENUE),
            },
          ],
  },
  {
    id: `${rowId}|0x31aa`,
    name: 'Payroll',
    address: '0x31AA...04d9',
    fullAddress: PAYROLL,
    safeHref: safeHref(BASE, PAYROLL),
    networks: [BASE],
    networkLabel: 'Base',
    change: down('$4,543.07', '0.2%'),
    balance: '$2,120,000.00',
    balanceCopyValue: '2120000.00',
    isUnavailable: false,
    isPartial: false,
    isRemoved: false,
    networkLines: [],
  },
  {
    id: `${rowId}|0xc0de`,
    name: 'Grants',
    address: '0xc0De...6e11',
    fullAddress: GRANTS,
    safeHref: safeHref(OPTIMISM, GRANTS),
    networks: [OPTIMISM],
    networkLabel: 'Optimism',
    change: NO_CHANGE,
    balance: '$1,045,923.55',
    balanceCopyValue: '1045923.55',
    isUnavailable: false,
    isPartial: false,
    isRemoved: false,
    networkLines: [],
  },
]

const USDC_LOGO =
  'mock-assets/safe-transaction-assets.safe.global/tokens/logos/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48.webp'

// WBTC and USDT have no logo: they show the fallback
const assetLines: ReportAssetLine[] = [
  {
    id: 'USDC|token',
    symbol: 'USDC',
    kind: 'Token',
    logoUri: USDC_LOGO,
    quantity: '6,410,000.5',
    quantityChange: up('120,000 USDC', '1.9%'),
    balance: '$6,410,000.50',
    balanceCopyValue: '6410000.50',
  },
  {
    id: 'ETH|token',
    symbol: 'ETH',
    kind: 'Token',
    logoUri: 'mock-assets/cdn.zerion.io/eth.webp',
    quantity: '1,302.44',
    quantityChange: down('14.5 ETH', '1.1%'),
    balance: '$4,444,664.32',
    balanceCopyValue: '4444664.32',
  },
  {
    id: 'USDC|Aave V3',
    symbol: 'USDC',
    kind: 'Aave V3 position',
    logoUri: USDC_LOGO,
    quantity: '1,200,000',
    quantityChange: NO_CHANGE,
    balance: '$1,200,000.00',
    balanceCopyValue: '1200000.00',
  },
  {
    id: 'WBTC|token',
    symbol: 'WBTC',
    kind: 'Token',
    quantity: '18.25',
    quantityChange: NO_CHANGE,
    balance: '$1,755,832.50',
    balanceCopyValue: '1755832.50',
  },
  {
    id: 'USDT|Aave V3',
    symbol: 'USDT',
    kind: 'Aave V3 position',
    quantity: '−200,000',
    quantityChange: NO_CHANGE,
    balance: '−$200,000.00',
    balanceCopyValue: '-200000.00',
  },
]

type MonthEnd = { id: string; short: string; month: string; total: string; amount: number; change: ReportChange }

const MONTH_ENDS: MonthEnd[] = [
  {
    id: NOVEMBER,
    short: 'Nov',
    month: 'November',
    total: '$18,120,334.12',
    amount: 18120334.12,
    change: up('$278,314.24', '1.6%'),
  },
  {
    id: '2026-10',
    short: 'Oct',
    month: 'October',
    total: '$17,842,019.88',
    amount: 17842019.88,
    change: up('$581,574.85', '3.4%'),
  },
  {
    id: '2026-09',
    short: 'Sep',
    month: 'September',
    total: '$17,260,445.03',
    amount: 17260445.03,
    change: up('$355,332.33', '2.1%'),
  },
  {
    id: '2026-08',
    short: 'Aug',
    month: 'August',
    total: '$16,905,112.70',
    amount: 16905112.7,
    change: down('$205,867.71', '1.2%'),
  },
  {
    id: '2026-07',
    short: 'Jul',
    month: 'July',
    total: '$17,110,980.41',
    amount: 17110980.41,
    change: up('$630,760.26', '3.8%'),
  },
  { id: '2026-06', short: 'Jun', month: 'June', total: '$16,480,220.15', amount: 16480220.15, change: DASH },
]

const NOW_TOTAL = '$18,558,546.50'
const NOW_AMOUNT = 18558546.5

const row = (base: Omit<ReportRow, 'bySafeAccount' | 'byAsset'>, unavailableName?: string): ReportRow => ({
  ...base,
  bySafeAccount: safeLines(base.id, unavailableName),
  byAsset: assetLines,
})

const nowRow = (unavailableName?: string): ReportRow =>
  row(
    {
      id: 'now',
      label: 'Now',
      safeAccounts: unavailableName ? '3 of 4' : '4',
      currency: 'USD',
      change: unavailableName ? DASH : up('$438,212.38', '2.4%'),
      total: NOW_TOTAL,
      totalCopyValue: '18558546.50',
      isCurrencyLocked: false,
    },
    unavailableName,
  )

const monthEndRow = (monthEnd: MonthEnd, currency = 'USD'): ReportRow =>
  row({
    id: monthEnd.id,
    label: `End of ${monthEnd.month} 2026`,
    safeAccounts: '4',
    currency,
    isCurrencyLocked: true,
    change: monthEnd.change,
    total: monthEnd.total,
    totalCopyValue: monthEnd.amount.toFixed(2),
  })

const chartOf = (monthEnds: MonthEnd[]): ReportChart =>
  toReportChart([
    ...[...monthEnds].reverse().map((monthEnd) => ({
      id: monthEnd.id,
      label: monthEnd.short,
      tooltipTitle: `End of ${monthEnd.month} 2026`,
      value: monthEnd.total,
      isCurrent: false,
      amount: monthEnd.amount,
    })),
    { id: 'now', label: 'Now', tooltipTitle: 'Now', value: NOW_TOTAL, isCurrent: true, amount: NOW_AMOUNT },
  ])

export const REPORT_ROWS: ReportRow[] = [nowRow(), ...MONTH_ENDS.map((monthEnd) => monthEndRow(monthEnd))]

export const REPORT_CHART = chartOf(MONTH_ENDS)

const removedSafeLine = (rowId: string): ReportSafeLine => ({
  id: `${rowId}|0xbeef`,
  name: 'Old treasury',
  address: '0xbeEF...71c3',
  fullAddress: OLD_TREASURY,
  safeHref: safeHref(ETHEREUM, OLD_TREASURY),
  networks: [ETHEREUM],
  networkLabel: 'Ethereum',
  change: down('$12,400.00', '100%'),
  balance: '$0.00',
  balanceCopyValue: '0',
  isUnavailable: false,
  isPartial: false,
  isRemoved: true,
  networkLines: [],
})

/** November: one Safe account left the Workspace, and Revenue inflows could not be read on Base. */
export const REMOVED_AND_PARTIAL_ROWS: ReportRow[] = REPORT_ROWS.map((reportRow) =>
  reportRow.id === NOVEMBER
    ? {
        ...reportRow,
        bySafeAccount: [
          ...reportRow.bySafeAccount.map((line) =>
            line.name === 'Revenue inflows' ? { ...line, isPartial: true, change: DASH } : line,
          ),
          removedSafeLine(NOVEMBER),
        ],
      }
    : reportRow,
)

export const DAY_ONE_ROWS: ReportRow[] = [{ ...nowRow(), change: DASH }]

/** Every Safe account was removed: Now has nothing to break down, the month ends keep theirs. */
export const NO_SAFE_ACCOUNTS_NOW_ROWS: ReportRow[] = REPORT_ROWS.map((reportRow) =>
  reportRow.id === 'now'
    ? {
        ...reportRow,
        safeAccounts: '0',
        change: DASH,
        total: '$0.00',
        totalCopyValue: '0',
        bySafeAccount: [],
        byAsset: [],
      }
    : reportRow,
)

export const DAY_ONE_CHART = chartOf([])

export const UNAVAILABLE_ROWS: ReportRow[] = [
  nowRow('Revenue inflows'),
  ...MONTH_ENDS.map((monthEnd) => monthEndRow(monthEnd)),
]

const inEuro = (reportRow: ReportRow): ReportRow =>
  JSON.parse(JSON.stringify(reportRow).replaceAll('$', '€').replaceAll('USD', 'EUR'))

/** The currency changed from USD to EUR in November: October and older stay in USD and do not compare. */
export const MIXED_CURRENCY_ROWS: ReportRow[] = REPORT_ROWS.map((reportRow) => {
  if (reportRow.id === 'now') return inEuro(reportRow)
  if (reportRow.id === NOVEMBER) return inEuro({ ...reportRow, change: DASH })
  return reportRow
})

export const MIXED_CURRENCY_CHART: ReportChart = {
  ...REPORT_CHART,
  points: REPORT_CHART.points.map((point) =>
    point.id === 'now' || point.id === NOVEMBER ? { ...point, value: point.value.replaceAll('$', '€') } : point,
  ),
}

export const STATEMENT: BalanceStatement = {
  workspaceName: 'Acme Treasury',
  asOf: 'End of November 2026. Prices at 00:00 UTC on 1 December 2026.',
  total: '$18,120,334.12',
  totalCopyValue: '18120334.12',
  fileName: 'safe-balances_acme-treasury_2026-11-30.csv',
  groups: [
    {
      id: '0x7443',
      name: 'Treasury main',
      address: '0x7443...5289',
      subtotal: '$11,904,220.18',
      isUnavailable: false,
      lines: [
        {
          id: '1|ETH',
          asset: 'ETH',
          network: 'Ethereum',
          quantity: '412.5',
          price: '$3,412.55',
          balance: '$1,407,676.88',
        },
        {
          id: '1|USDC',
          asset: 'USDC',
          network: 'Ethereum',
          quantity: '2,150,000',
          price: '$1.00',
          balance: '$2,150,000.00',
        },
        {
          id: '1|WBTC',
          asset: 'WBTC',
          network: 'Ethereum',
          quantity: '18.25',
          price: '$96,210.00',
          balance: '$1,755,832.50',
        },
        {
          id: '1|USDC|Aave V3',
          asset: 'USDC',
          protocol: 'Aave V3',
          network: 'Ethereum',
          quantity: '1,200,000',
          price: '$1.00',
          balance: '$1,200,000.00',
        },
        {
          id: '1|USDT|Aave V3',
          asset: 'USDT',
          protocol: 'Aave V3',
          network: 'Ethereum',
          quantity: '−200,000',
          price: '$1.00',
          balance: '−$200,000.00',
        },
        {
          id: '42161|USDC',
          asset: 'USDC',
          network: 'Arbitrum',
          quantity: '340,000.5',
          price: '$1.00',
          balance: '$340,000.50',
        },
      ],
    },
    {
      id: '0x9f1c',
      name: 'Revenue inflows',
      address: '0x9f1C...A7b2',
      subtotal: '$3,488,402.77',
      isUnavailable: false,
      lines: [
        {
          id: '1|ETH',
          asset: 'ETH',
          network: 'Ethereum',
          quantity: '767.8',
          price: '$3,412.55',
          balance: '$2,620,155.89',
        },
        {
          id: '8453|USDC',
          asset: 'USDC',
          network: 'Base',
          quantity: '868,246.88',
          price: '$1.00',
          balance: '$868,246.88',
        },
      ],
    },
    {
      id: '0x31aa',
      name: 'Payroll',
      address: '0x31AA...04d9',
      subtotal: '$2,120,000.00',
      isUnavailable: false,
      lines: [
        {
          id: '8453|USDC',
          asset: 'USDC',
          network: 'Base',
          quantity: '2,120,000',
          price: '$1.00',
          balance: '$2,120,000.00',
        },
      ],
    },
    {
      id: '0xc0de',
      name: 'Grants',
      address: '0xc0De...6e11',
      subtotal: '$1,045,923.55',
      isUnavailable: false,
      lines: [
        {
          id: '10|USDC',
          asset: 'USDC',
          network: 'Optimism',
          quantity: '1,045,923.55',
          price: '$1.00',
          balance: '$1,045,923.55',
        },
      ],
    },
  ],
}

const RESERVE = '0xa11C00000000000000000000000000000000E5e5'
const UNNAMED = '0xD00d000000000000000000000000000000001dea'
const EVERY_NETWORK = [ETHEREUM, ARBITRUM, BASE, OPTIMISM]

const longNameSafeLine = (rowId: string): ReportSafeLine => ({
  id: `${rowId}|0xa11c`,
  name: 'Operations reserve for the European subsidiaries and their payroll providers',
  address: '0xa11C...E5e5',
  fullAddress: RESERVE,
  networks: EVERY_NETWORK,
  networkLabel: '4 networks',
  change: up('$98,765,432,109.87', '8.7%'),
  balance: '$1,234,567,890,123.45',
  balanceCopyValue: '1234567890123.45',
  isUnavailable: false,
  isPartial: false,
  isRemoved: false,
  networkLines: EVERY_NETWORK.map((network) => ({
    id: `${rowId}|0xa11c|${network.chainId}`,
    network,
    change: up('$24,691,358,027.46', '8.7%'),
    balance: '$308,641,972,530.86',
    balanceCopyValue: '308641972530.86',
    safeHref: safeHref(network, RESERVE),
  })),
})

/** The address book has no name for it, so its short address stands in. */
const unnamedSafeLine = (rowId: string): ReportSafeLine => ({
  id: `${rowId}|0xd00d`,
  name: '0xD00d...1dea',
  address: '0xD00d...1dea',
  fullAddress: UNNAMED,
  safeHref: safeHref(ARBITRUM, UNNAMED),
  networks: [ARBITRUM],
  networkLabel: 'Arbitrum',
  change: down('$1,200.00', '3.1%'),
  balance: '$37,440.12',
  balanceCopyValue: '37440.12',
  isUnavailable: false,
  isPartial: false,
  isRemoved: false,
  networkLines: [],
})

const edgeAssetLines: ReportAssetLine[] = [
  {
    id: 'BPT|Balancer V2',
    symbol: 'B-stETH-STABLE-wstETH-WETH-BPT',
    network: 'Ethereum, Arbitrum, Base',
    kind: 'Balancer V2 position',
    quantity: '123,456,789,012.123456',
    quantityChange: up('9,876,543,210.98 B-stETH-STABLE-wstETH-WETH-BPT', '8.7%'),
    balance: '$1,234,567,890,123.45',
    balanceCopyValue: '1234567890123.45',
  },
  {
    id: 'xyz|token',
    symbol: 'xyz',
    kind: 'Token',
    quantity: '0.000001',
    quantityChange: down('0.000004 xyz', '80%'),
    balance: '$0.00',
    balanceCopyValue: '0',
  },
]

/** November with a long name, a Safe account without one, balances in the trillions and a long asset symbol. */
export const EDGE_CASE_ROWS: ReportRow[] = REPORT_ROWS.map((reportRow) =>
  reportRow.id === NOVEMBER
    ? {
        ...reportRow,
        safeAccounts: '6',
        change: up('$98,765,432,109.87', '8.7%'),
        total: '$1,234,586,047,784.75',
        totalCopyValue: '1234586047784.75',
        bySafeAccount: [longNameSafeLine(NOVEMBER), unnamedSafeLine(NOVEMBER), ...reportRow.bySafeAccount],
        byAsset: [...edgeAssetLines, ...reportRow.byAsset],
      }
    : reportRow,
)
