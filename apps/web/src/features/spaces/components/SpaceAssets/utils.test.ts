import { faker } from '@faker-js/faker'
import { parseUnits } from 'ethers'
import type { Protocol } from '@safe-global/store/gateway/AUTO_GENERATED/positions'
import { balanceBuilder, erc20TokenBuilder } from '@/tests/builders/balances'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import {
  aggregateReports,
  filterAssetsSafes,
  groupHoldings,
  NO_ASSETS_FILTERS,
  searchHoldings,
  summarizeHoldings,
  toChainAssetsState,
  toAssetsSafes,
  toHoldings,
  toRowId,
  type AssetHolding,
} from './utils'

const address = () => faker.finance.ethereumAddress()

const TRUSTED = { trusted: true }

const usdc = (amount: string, fiatBalance: string) =>
  balanceBuilder()
    .with({
      balance: amount,
      fiatBalance,
      tokenInfo: {
        ...erc20TokenBuilder().with({ symbol: 'USDC', name: 'USD Coin', decimals: 6 }).build(),
        ...TRUSTED,
      },
    })
    .build()

const nativeEth = () =>
  balanceBuilder()
    .with({
      balance: '1',
      tokenInfo: { ...erc20TokenBuilder().with({ symbol: 'ETH' }).build(), type: 'NATIVE_TOKEN' },
    })
    .build()

type HoldingOverrides = Omit<Partial<AssetHolding>, 'amount'> & { amount?: string }

const holding = ({ amount = '1', decimals = 18, ...overrides }: HoldingOverrides): AssetHolding => ({
  id: faker.string.uuid(),
  safeAddress: address(),
  chainId: '1',
  assetKey: 'ETH',
  name: 'Ether',
  symbol: 'ETH',
  isPosition: false,
  type: 'Token',
  amount: parseUnits(amount, decimals),
  decimals,
  fiat: 1,
  ...overrides,
})

describe('toChainAssetsState', () => {
  const loaded = {
    skip: false,
    isUnsupported: false,
    isDeployed: true,
    isLoading: false,
    hasBalances: true,
    hasError: false,
  }

  it.each([
    ['pending', { skip: true, isUnsupported: true }],
    ['unsupported', { isUnsupported: true, isDeployed: false }],
    ['inactive', { isDeployed: false }],
    ['ready', { hasError: true }],
    ['loading', { isLoading: true }],
    ['error', { hasBalances: false, hasError: true }],
    ['error', { hasBalances: false, isLoading: true, hasError: true }],
    ['loading', { hasBalances: false }],
  ] as const)('is %s for %o', (expected, load) => {
    expect(toChainAssetsState({ ...loaded, ...load })).toBe(expected)
  })
})

describe('toAssetsSafes', () => {
  it('groups the networks of one address, ignoring the address case, in the given order', () => {
    const first = address()
    const second = address()

    const safes = toAssetsSafes([
      safeItemBuilder().with({ address: first, chainId: '1' }).build(),
      safeItemBuilder().with({ address: second, chainId: '1' }).build(),
      safeItemBuilder()
        .with({ address: first.toUpperCase().replace('0X', '0x'), chainId: '10' })
        .build(),
    ])

    expect(safes.map(({ address, chainIds }) => ({ address, chainIds }))).toEqual([
      { address: first, chainIds: ['1', '10'] },
      { address: second, chainIds: ['1'] },
    ])
  })

  it('keeps the first name a Safe has on any of its networks', () => {
    const safe = address()

    const [result] = toAssetsSafes([
      safeItemBuilder().with({ address: safe, chainId: '1', name: undefined }).build(),
      safeItemBuilder().with({ address: safe, chainId: '10', name: 'Treasury' }).build(),
    ])

    expect(result.name).toBe('Treasury')
  })
})

describe('filterAssetsSafes', () => {
  const first = address()
  const second = address()
  const safes = [
    { address: first, chainIds: ['1', '10'] },
    { address: second, chainIds: ['137'] },
  ]

  it('keeps every Safe and network without filters', () => {
    expect(filterAssetsSafes(safes, NO_ASSETS_FILTERS)).toEqual(safes)
  })

  it('keeps only the chosen Safes', () => {
    expect(filterAssetsSafes(safes, { safes: [second], chainIds: [] })).toEqual([safes[1]])
  })

  it('keeps only the chosen networks and drops the Safes left without one', () => {
    expect(filterAssetsSafes(safes, { safes: [], chainIds: ['10'] })).toEqual([{ address: first, chainIds: ['10'] }])
  })
})

describe('toHoldings', () => {
  it('turns the non-empty tokens and the positions of a Safe on a network into holdings', () => {
    const safe = address()
    const staking: Protocol = {
      protocol: 'staking',
      protocol_metadata: { name: 'Staking', icon: { url: null } },
      fiatTotal: '50',
      items: [
        {
          name: 'Staked',
          items: [
            {
              balance: '2000000',
              fiatBalance: '50',
              fiatConversion: '1',
              fiatBalance24hChange: null,
              position_type: 'staked',
              tokenInfo: {
                address: address(),
                decimals: 6,
                logoUri: '',
                name: 'USD Coin',
                symbol: 'USDC',
                type: 'ERC20',
              },
            },
          ],
        },
      ],
    }
    const balances = { fiatTotal: '15', items: [usdc('15000000', '15'), usdc('0', '0')] }

    const holdings = toHoldings(safe, '10', balances, [staking])

    expect(holdings).toEqual([
      expect.objectContaining({
        safeAddress: safe,
        chainId: '10',
        assetKey: 'USDC',
        type: 'Token',
        amount: 15000000n,
        decimals: 6,
        fiat: 15,
      }),
      expect.objectContaining({
        assetKey: 'USDC',
        isPosition: true,
        type: 'Staking',
        protocol: 'Staking',
        amount: 2000000n,
        fiat: 50,
      }),
    ])
  })
})

describe('toHoldings with a loan', () => {
  const lending = (): Protocol => {
    const gho = { address: address(), decimals: 18, logoUri: '', name: 'GHO', symbol: 'GHO', type: 'ERC20' as const }
    return {
      protocol: 'lending',
      protocol_metadata: { name: 'Lending', icon: { url: null } },
      fiatTotal: '-2000',
      items: [
        {
          name: 'Borrowed',
          items: [
            {
              balance: '2000000000000000000000',
              fiatBalance: '-2000',
              fiatConversion: '1',
              fiatBalance24hChange: null,
              position_type: 'loan',
              tokenInfo: gho,
            },
          ],
        },
      ],
    }
  }

  it('counts what a loan owes as a negative amount, as its value is', () => {
    const [loan] = toHoldings(address(), '1', undefined, [lending()])

    expect(loan).toEqual(expect.objectContaining({ assetKey: 'GHO', amount: -2000000000000000000000n, fiat: -2000 }))
  })

  it('keeps a position on a testnet apart from the same asset on a mainnet', () => {
    const [mainnet] = toHoldings(address(), '1', undefined, [lending()])
    const [sepolia] = toHoldings(address(), '11155111', undefined, [lending()], true)

    expect([mainnet.assetKey, sepolia.assetKey]).toEqual(['GHO', '11155111:GHO'])
  })
})

describe('toHoldings asset keys', () => {
  const token = (symbol: string, trusted?: boolean) =>
    balanceBuilder()
      .with({
        balance: '1',
        tokenInfo: { ...erc20TokenBuilder().with({ symbol }).build(), ...(trusted === undefined ? {} : { trusted }) },
      })
      .build()

  it('sums a trusted token by its symbol and keeps an untrusted one with the same symbol apart', () => {
    const fake = token('USDC', false)
    const balances = { fiatTotal: '0', items: [token('usdc', true), fake] }

    const keys = toHoldings(address(), '1', balances, undefined).map(({ assetKey }) => assetKey)

    expect(keys).toEqual(['USDC', `1:${fake.tokenInfo.address.toLowerCase()}`])
  })

  it('sums a trusted token on two networks into one asset', () => {
    const [ethereum] = toHoldings(address(), '1', { fiatTotal: '0', items: [token('USDC', true)] }, undefined)
    const [polygon] = toHoldings(address(), '137', { fiatTotal: '0', items: [token('USDC', true)] }, undefined)

    expect([ethereum.assetKey, polygon.assetKey]).toEqual(['USDC', 'USDC'])
  })

  it('keeps a lookalike token without a trusted flag apart from the trusted token with its symbol', () => {
    const lookalike = token('USDC')
    const balances = { fiatTotal: '0', items: [token('USDC', true), lookalike] }

    const keys = toHoldings(address(), '1', balances, undefined).map(({ assetKey }) => assetKey)

    expect(keys).toEqual(['USDC', `1:${lookalike.tokenInfo.address.toLowerCase()}`])
  })

  it('keeps a lookalike token apart even when it holds more than the trusted token', () => {
    const lookalike = balanceBuilder()
      .with({
        balance: '5000000000000',
        fiatBalance: '0.02',
        tokenInfo: erc20TokenBuilder().with({ symbol: 'USDC', decimals: 6 }).build(),
      })
      .build()

    const [tokens] = groupHoldings(
      toHoldings(address(), '1', { fiatTotal: '0', items: [usdc('1000000', '1'), lookalike] }, undefined),
    )

    expect(tokens.rows.map(({ amount }) => amount)).toEqual(['1', '5000000'])
  })

  it('keeps the native token of a testnet apart from the same symbol on a mainnet', () => {
    const [mainnet] = toHoldings(address(), '1', { fiatTotal: '0', items: [nativeEth()] }, undefined, false)
    const [sepolia] = toHoldings(address(), '11155111', { fiatTotal: '0', items: [nativeEth()] }, undefined, true)

    expect([mainnet.assetKey, sepolia.assetKey]).toEqual(['ETH', '11155111:native'])
  })

  it('keeps a trusted token of a testnet apart from the same symbol on a mainnet', () => {
    const sepoliaUsdc = token('USDC', true)

    const [mainnet] = toHoldings(address(), '1', { fiatTotal: '0', items: [token('USDC', true)] }, undefined)
    const [sepolia] = toHoldings(address(), '11155111', { fiatTotal: '0', items: [sepoliaUsdc] }, undefined, true)

    expect([mainnet.assetKey, sepolia.assetKey]).toEqual([
      'USDC',
      `11155111:${sepoliaUsdc.tokenInfo.address.toLowerCase()}`,
    ])
  })

  it('keeps a token without a trusted flag apart, by its network and address', () => {
    const dai = token('DAI')

    const [holding] = toHoldings(address(), '1', { fiatTotal: '0', items: [dai] }, undefined)

    expect(holding.assetKey).toBe(`1:${dai.tokenInfo.address.toLowerCase()}`)
  })
})

describe('summarizeHoldings', () => {
  it('sums the tokens and the positions apart', () => {
    const summary = summarizeHoldings([
      holding({ fiat: 10 }),
      holding({ fiat: 5 }),
      holding({ fiat: 20, isPosition: true }),
    ])

    expect(summary).toEqual({ tokens: 15, positions: 20 })
  })
})

describe('aggregateReports', () => {
  it('is loading while a network has no report or waits for its turn', () => {
    const result = aggregateReports([{ state: 'ready', holdings: [] }, undefined, { state: 'pending' }])

    expect(result).toEqual({ isLoading: true, loadingCount: 2, isPartial: false })
  })

  it('is partial when a network failed, is unsupported or left out its positions', () => {
    expect(aggregateReports([{ state: 'error' }]).isPartial).toBe(true)
    expect(aggregateReports([{ state: 'unsupported' }]).isPartial).toBe(true)
    expect(aggregateReports([{ state: 'ready', holdings: [], isPartial: true }]).isPartial).toBe(true)
  })
})

describe('searchHoldings', () => {
  const treasury = address()
  const ops = address()
  const ether = holding({ name: 'Ether', symbol: 'ETH', safeAddress: treasury })
  const opsEther = holding({ name: 'Ether', symbol: 'ETH', safeAddress: ops })
  const usdCoin = holding({ name: 'USD Coin', symbol: 'USDC', assetKey: 'USDC', safeAddress: ops })
  const names = (item: AssetHolding) => [item.safeAddress === treasury ? 'Treasury' : 'Operations', 'Gnosis Chain']

  it('keeps every holding of the assets matching every word, ignoring case, without opening them', () => {
    const result = searchHoldings([ether, opsEther, usdCoin], 'ETH', names)

    expect(result.holdings).toEqual([ether, opsEther])
    expect(result.expandedRowIds.size).toBe(0)
  })

  it('narrows the assets to the holdings of the Safe whose name matches, and opens their rows', () => {
    const result = searchHoldings([ether, opsEther, usdCoin], 'treasury', names)

    expect(result.holdings).toEqual([ether])
    expect([...result.expandedRowIds]).toEqual([toRowId(ether)])
  })

  it('narrows the assets to the holdings of the Safe whose address matches, and opens their rows', () => {
    const result = searchHoldings([ether, opsEther, usdCoin], ops.slice(2, 12).toUpperCase(), names)

    expect(result.holdings).toEqual([opsEther, usdCoin])
    expect([...result.expandedRowIds]).toEqual([toRowId(opsEther), toRowId(usdCoin)])
  })

  it('narrows the assets to the holdings on the network whose name matches, and opens their rows', () => {
    const gnosisEther = holding({ name: 'Ether', symbol: 'ETH', safeAddress: treasury, chainId: '100' })
    const byNetwork = (item: AssetHolding) => ['Treasury', item.chainId === '100' ? 'Gnosis Chain' : 'Ethereum']

    const result = searchHoldings([ether, gnosisEther, usdCoin], 'gnosis', byNetwork)

    expect(result.holdings).toEqual([gnosisEther])
    expect([...result.expandedRowIds]).toEqual([toRowId(gnosisEther)])
  })

  it('keeps every holding without a search', () => {
    expect(searchHoldings([ether, usdCoin], '  ', () => []).holdings).toEqual([ether, usdCoin])
  })
})

describe('groupHoldings', () => {
  const treasury = address()
  const ops = address()

  it('puts tokens before positions, whatever their values', () => {
    const groups = groupHoldings([
      holding({ fiat: 1 }),
      holding({ isPosition: true, type: 'Staked', protocol: 'Staking', fiat: 100 }),
    ])

    expect(groups.map(({ id, fiat }) => [id, fiat])).toEqual([
      ['tokens', 1],
      ['positions', 100],
    ])
  })

  it('sums an asset into one row across Safes and networks, highest value first', () => {
    const [tokens] = groupHoldings([
      holding({ safeAddress: treasury, chainId: '1', amount: '1', fiat: 3000 }),
      holding({ safeAddress: ops, chainId: '1', amount: '1', fiat: 3000 }),
      holding({ safeAddress: ops, chainId: '10', amount: '0.5', fiat: 1500 }),
      holding({ safeAddress: treasury, assetKey: 'USDC', symbol: 'USDC', amount: '10000', fiat: 10000 }),
    ])

    expect(tokens.rows.map(({ assetKey, amount, fiat, chainIds }) => ({ assetKey, amount, fiat, chainIds }))).toEqual([
      { assetKey: 'USDC', amount: '10000', fiat: 10000, chainIds: ['1'] },
      { assetKey: 'ETH', amount: '2.5', fiat: 7500, chainIds: ['1', '10'] },
    ])
  })

  it('lists the larger debt first', () => {
    const [positions] = groupHoldings([
      holding({ isPosition: true, type: 'Debt', assetKey: 'GHO', amount: '-50', fiat: -50 }),
      holding({ isPosition: true, type: 'Debt', assetKey: 'DAI', amount: '-200', fiat: -200 }),
      holding({ isPosition: true, type: 'Deposit', assetKey: 'USDC', amount: '100', fiat: 100 }),
    ])

    expect(positions.rows.map(({ fiat }) => fiat)).toEqual([-200, 100, -50])
  })

  it('sums the amounts of an asset with other decimals on another network exactly', () => {
    const [tokens] = groupHoldings([
      holding({ chainId: '1', assetKey: 'USDC', amount: '1.5', decimals: 6 }),
      holding({ chainId: '56', assetKey: 'USDC', amount: '0.000001000000000001', decimals: 18 }),
    ])

    expect(tokens.rows[0].amount).toBe('1.500001000000000001')
  })

  it('takes what a loan owes away from the amount of the same asset deposited', () => {
    const [, positions] = groupHoldings([
      holding({}),
      holding({ isPosition: true, type: 'Debt', protocol: 'Lending', amount: '-2.5', fiat: -5000 }),
      holding({ isPosition: true, type: 'Debt', protocol: 'Lending', chainId: '10', amount: '1', fiat: 2000 }),
    ])

    expect(positions.rows[0]).toEqual(expect.objectContaining({ amount: '-1.5', fiat: -3000, price: 2000 }))
  })

  it('lists the Safes holding an asset, highest balance first, each with its share of the asset per network', () => {
    const [tokens] = groupHoldings([
      holding({ safeAddress: treasury, chainId: '1', amount: '1', fiat: 3000 }),
      holding({ safeAddress: ops, chainId: '10', amount: '0.5', fiat: 1500 }),
      holding({ safeAddress: ops, chainId: '1', amount: '1', fiat: 3000 }),
    ])

    expect(tokens.rows[0].safes).toEqual([
      {
        safeAddress: ops,
        chainIds: ['10', '1'],
        amount: '1.5',
        fiat: 4500,
        share: 0.6,
        networks: [
          { chainId: '1', amount: '1', fiat: 3000, share: 0.4 },
          { chainId: '10', amount: '0.5', fiat: 1500, share: 0.2 },
        ],
      },
      {
        safeAddress: treasury,
        chainIds: ['1'],
        amount: '1',
        fiat: 3000,
        share: 0.4,
        networks: [{ chainId: '1', amount: '1', fiat: 3000, share: 0.4 }],
      },
    ])
  })

  it('orders the Safes by balance, not by value, when a network has no price', () => {
    const [tokens] = groupHoldings([
      holding({ safeAddress: treasury, amount: '1', fiat: 3000 }),
      holding({ safeAddress: ops, chainId: '10', amount: '5', fiat: 0 }),
    ])

    expect(tokens.rows[0].safes.map(({ safeAddress }) => safeAddress)).toEqual([ops, treasury])
  })

  it('weighs the share of an asset with other decimals on another network by its scaled amount', () => {
    const [tokens] = groupHoldings([
      holding({ safeAddress: treasury, chainId: '1', assetKey: 'USDC', amount: '3', decimals: 6 }),
      holding({ safeAddress: ops, chainId: '56', assetKey: 'USDC', amount: '1', decimals: 18 }),
    ])

    expect(tokens.rows[0].safes.map(({ share }) => share)).toEqual([0.75, 0.25])
  })

  it('has no share when the amounts of an asset add up to nothing', () => {
    const [, positions] = groupHoldings([
      holding({}),
      holding({ isPosition: true, type: 'Debt', amount: '1' }),
      holding({ isPosition: true, type: 'Debt', amount: '-1', chainId: '10' }),
    ])

    expect(positions.rows[0].safes.every(({ share }) => share === undefined)).toBe(true)
  })

  it('shows a testnet native token apart from the mainnet one', () => {
    const sepolia = toHoldings(
      address(),
      '11155111',
      {
        fiatTotal: '0',
        items: [nativeEth()],
      },
      undefined,
      true,
    )

    const [tokens] = groupHoldings([holding({ chainId: '1' }), ...sepolia])

    expect(tokens.rows.map(({ chainIds }) => chainIds)).toEqual(expect.arrayContaining([['1'], ['11155111']]))
    expect(tokens.rows).toHaveLength(2)
  })

  it('keeps each kind of position apart from the token it holds', () => {
    const groups = groupHoldings([
      holding({ safeAddress: treasury }),
      holding({ safeAddress: treasury, isPosition: true, type: 'Staked', protocol: 'Staking' }),
      holding({ safeAddress: ops, isPosition: true, type: 'Deposited', protocol: 'Lending' }),
    ])

    expect(groups.map(({ id, rows }) => [id, rows.map(({ type }) => type)])).toEqual([
      ['tokens', ['Token']],
      ['positions', ['Staked', 'Deposited']],
    ])
  })

  it('weights the 24h change of an asset by the value of each holding', () => {
    const [tokens] = groupHoldings([
      holding({ safeAddress: treasury, fiat: 3000, change: 10 }),
      holding({ safeAddress: ops, fiat: 1000, change: -10 }),
      holding({ safeAddress: ops, chainId: '10', fiat: 500 }),
    ])

    expect(tokens.rows[0].change).toBe(5)
  })

  it('prices an asset at its value per unit, averaged across its networks', () => {
    const [tokens] = groupHoldings([
      holding({ chainId: '1', amount: '1', fiat: 3000 }),
      holding({ chainId: '10', amount: '1', fiat: 3010 }),
    ])

    expect(tokens.rows[0].price).toBe(3005)
  })

  it('leaves the networks where an asset has no price out of its average price', () => {
    const [tokens] = groupHoldings([
      holding({ chainId: '1', amount: '1', fiat: 1 }),
      holding({ chainId: '10', amount: '1', fiat: 0 }),
    ])

    expect(tokens.rows[0].price).toBe(1)
  })

  it('has no price for an asset without a value', () => {
    const [tokens] = groupHoldings([holding({ amount: '5', fiat: 0 })])

    expect(tokens.rows[0].price).toBeUndefined()
  })

  it('has no 24h change when no holding of the asset has one', () => {
    const [tokens] = groupHoldings([holding({ fiat: 10 })])

    expect(tokens.rows[0].change).toBeUndefined()
  })

  it('leaves out a group with nothing in it', () => {
    expect(groupHoldings([holding({})]).map(({ id }) => id)).toEqual(['tokens'])
  })
})
