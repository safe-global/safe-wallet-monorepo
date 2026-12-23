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

const safeLines = (rowId: string, unavailableName?: string): ReportSafeLine[] => [
  {
    id: `${rowId}|0x7443`,
    name: 'Treasury main',
    address: '0x7443...5289',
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
      },
      {
        id: `${rowId}|0x7443|42161`,
        network: ARBITRUM,
        change: up('$13,827.82', '3.8%'),
        balance: '$382,085.15',
        balanceCopyValue: '382085.15',
      },
    ],
  },
  {
    id: `${rowId}|0x9f1c`,
    name: 'Revenue inflows',
    address: '0x9F1c...a7B2',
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
            },
            {
              id: `${rowId}|0x9f1c|8453`,
              network: BASE,
              change: up('$42,615.03', '5.2%'),
              balance: '$868,292.37',
              balanceCopyValue: '868292.37',
            },
          ],
  },
  {
    id: `${rowId}|0x31aa`,
    name: 'Payroll',
    address: '0x31aA...04d9',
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
    address: '0xC0De...6e11',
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

const assetLines: ReportAssetLine[] = [
  {
    id: 'USDC|token',
    symbol: 'USDC',
    kind: 'Token',
    quantity: '6,410,000.5',
    quantityChange: up('120,000 USDC', '1.9%'),
    balance: '$6,410,000.50',
    balanceCopyValue: '6410000.50',
  },
  {
    id: 'ETH|token',
    symbol: 'ETH',
    kind: 'Token',
    quantity: '1,302.44',
    quantityChange: down('14.5 ETH', '1.1%'),
    balance: '$4,444,664.32',
    balanceCopyValue: '4444664.32',
  },
  {
    id: 'USDC|Aave V3',
    symbol: 'USDC',
    kind: 'Aave V3 position',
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
  address: '0xBeEF...71c3',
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
  if (reportRow.id === 'now') {
    return inEuro(reportRow)
  }
  if (reportRow.id === NOVEMBER) {
    return inEuro({ ...reportRow, change: DASH })
  }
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
      isPartial: false,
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
      address: '0x9F1c...a7B2',
      subtotal: '$3,488,402.77',
      isUnavailable: false,
      isPartial: false,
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
      address: '0x31aA...04d9',
      subtotal: '$2,120,000.00',
      isUnavailable: false,
      isPartial: false,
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
      address: '0xC0De...6e11',
      subtotal: '$1,045,923.55',
      isUnavailable: false,
      isPartial: false,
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

/** Revenue inflows could not be read on one network, so its subtotal misses that network. */
export const PARTIAL_STATEMENT: BalanceStatement = {
  ...STATEMENT,
  groups: STATEMENT.groups.map((group) => (group.name === 'Revenue inflows' ? { ...group, isPartial: true } : group)),
}
