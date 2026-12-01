/**
 * Story fixtures for Workspace reports: a fictional Workspace, "Acme Treasury". Token contracts are the real
 * mainnet deployments; every Safe and amount is made up. `ACME_REPORT` is the API response and `ACME_REPORT_VIEW`
 * is what the app shows for it.
 */
import type { SpaceReport, SpaceReportSafe } from '@safe-global/store/gateway/spaceReports'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type { ReportsNowView } from '../types'

export const ACME_WORKSPACE_NAME = 'Acme Treasury'

export const ACME_SAFES = {
  coldReserve: '0x6b9523285e7CAB2DEc6994eCE3f4032CAeB7d5Af',
  treasuryMain: '0xf443D0Ac63e398a2F4fE4534C3b974821d72A3B3',
  ops: '0x1D0d75D5559a8dD0E947FB1A88673dF0D497472B',
  payroll: '0xac2a5B42a070b213F96217031bf2C6ef120c838B',
} as const

const WBTC = '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599'
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'

const GENERATED_AT = '2026-12-01T09:30:00.000Z'
const FETCHED_AT = '2026-12-01T09:29:52.000Z'

const ether = { tokenAddress: null, symbol: 'ETH', name: 'Ether', decimals: 18, logoUri: null }
const token = { kind: 'token' as const, protocol: null, positionType: null }

const PAYROLL_UNAVAILABLE: SpaceReportSafe = {
  chainId: '137',
  address: ACME_SAFES.payroll,
  name: 'Payroll',
  status: 'unavailable',
  fetchedAt: null,
  total: null,
  assets: [],
}

export const ACME_REPORT: SpaceReport = {
  currency: 'USD',
  generatedAt: GENERATED_AT,
  total: '6546725.00',
  safes: [
    {
      chainId: '1',
      address: ACME_SAFES.coldReserve,
      name: 'Cold reserve',
      status: 'ok',
      fetchedAt: FETCHED_AT,
      total: '3920000.00',
      assets: [
        {
          ...token,
          tokenAddress: WBTC,
          symbol: 'WBTC',
          name: 'Wrapped BTC',
          decimals: 8,
          logoUri: null,
          balance: '4000000000',
          price: '98000',
          value: '3920000',
        },
      ],
    },
    {
      chainId: '1',
      address: ACME_SAFES.treasuryMain,
      name: 'Treasury main',
      status: 'ok',
      fetchedAt: FETCHED_AT,
      total: '2583600.00',
      assets: [
        { ...token, ...ether, balance: '400000000000000000000', price: '3450', value: '1380000' },
        {
          kind: 'position',
          protocol: 'Aave V3',
          positionType: 'deposit',
          tokenAddress: USDC,
          symbol: 'USDC',
          name: 'USD Coin',
          decimals: 6,
          logoUri: null,
          balance: '1203600000000',
          price: '1',
          value: '1203600',
        },
      ],
    },
    {
      chainId: '8453',
      address: ACME_SAFES.ops,
      name: 'Ops',
      status: 'ok',
      fetchedAt: FETCHED_AT,
      total: '43125.00',
      assets: [{ ...token, ...ether, balance: '12500000000000000000', price: '3450', value: '43125' }],
    },
    PAYROLL_UNAVAILABLE,
  ],
}

export const ACME_REPORT_ALL_READ: SpaceReport = {
  ...ACME_REPORT,
  safes: ACME_REPORT.safes.filter((safe) => safe.status === 'ok'),
}

export const ACME_REPORT_NO_SAFES: SpaceReport = { ...ACME_REPORT, total: '0', safes: [] }

export const ACME_REPORT_VIEW: ReportsNowView = {
  total: '$ 6,546,725.00',
  totalCopyValue: '6546725.00',
  asOf: 'As of 09:30 UTC',
  unreadNotice: '1 of 4 Safe accounts could not be read',
  bySafeAccount: [
    {
      id: ACME_SAFES.coldReserve,
      name: 'Cold reserve',
      detail: shortenAddress(ACME_SAFES.coldReserve),
      network: 'Ethereum',
      value: '$ 3,920,000.00',
    },
    {
      id: ACME_SAFES.treasuryMain,
      name: 'Treasury main',
      detail: shortenAddress(ACME_SAFES.treasuryMain),
      network: 'Ethereum',
      value: '$ 2,583,600.00',
    },
    { id: ACME_SAFES.ops, name: 'Ops', detail: shortenAddress(ACME_SAFES.ops), network: 'Base', value: '$ 43,125.00' },
    {
      id: ACME_SAFES.payroll,
      name: 'Payroll',
      detail: shortenAddress(ACME_SAFES.payroll),
      network: 'Polygon',
      value: '—',
      isUnavailable: true,
    },
  ],
  byAsset: [
    { id: `1:${WBTC}`, name: 'WBTC', network: 'Ethereum', quantity: '40', value: '$ 3,920,000.00' },
    { id: '1:native', name: 'ETH', network: 'Ethereum', quantity: '400', value: '$ 1,380,000.00' },
    {
      id: `1:${USDC}:Aave V3:deposit`,
      name: 'USDC',
      detail: 'Aave V3 deposit',
      network: 'Ethereum',
      quantity: '1,203,600',
      value: '$ 1,203,600.00',
    },
    { id: '8453:native', name: 'ETH', network: 'Base', quantity: '12.5', value: '$ 43,125.00' },
  ],
  exportPreview: {
    workspaceName: ACME_WORKSPACE_NAME,
    asOf: 'As of 1 Dec 2026, 09:30 UTC',
    total: '$ 6,546,725.00',
    totalCopyValue: '6546725.00',
    fileName: 'safe-balances_acme-treasury_2026-12-01.csv',
    groups: [
      {
        id: ACME_SAFES.coldReserve,
        name: 'Cold reserve',
        address: shortenAddress(ACME_SAFES.coldReserve),
        subtotal: '$ 3,920,000.00',
        isUnavailable: false,
        lines: [
          {
            id: `1:${WBTC}`,
            asset: 'WBTC',
            network: 'Ethereum',
            quantity: '40',
            price: '$ 98,000.00',
            value: '$ 3,920,000.00',
          },
        ],
      },
      {
        id: ACME_SAFES.treasuryMain,
        name: 'Treasury main',
        address: shortenAddress(ACME_SAFES.treasuryMain),
        subtotal: '$ 2,583,600.00',
        isUnavailable: false,
        lines: [
          {
            id: '1:native',
            asset: 'ETH',
            network: 'Ethereum',
            quantity: '400',
            price: '$ 3,450.00',
            value: '$ 1,380,000.00',
          },
          {
            id: `1:${USDC}:Aave V3:deposit`,
            asset: 'USDC',
            protocol: 'Aave V3 deposit',
            network: 'Ethereum',
            quantity: '1,203,600',
            price: '$ 1.00',
            value: '$ 1,203,600.00',
          },
        ],
      },
      {
        id: ACME_SAFES.ops,
        name: 'Ops',
        address: shortenAddress(ACME_SAFES.ops),
        subtotal: '$ 43,125.00',
        isUnavailable: false,
        lines: [
          {
            id: '8453:native',
            asset: 'ETH',
            network: 'Base',
            quantity: '12.5',
            price: '$ 3,450.00',
            value: '$ 43,125.00',
          },
        ],
      },
      {
        id: ACME_SAFES.payroll,
        name: 'Payroll',
        address: shortenAddress(ACME_SAFES.payroll),
        subtotal: '—',
        isUnavailable: true,
        lines: [],
      },
    ],
  },
}
