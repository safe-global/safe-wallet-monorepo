import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import { toRow } from './catalogue'
import { EARN_OPTIONS, EARN_SHELF, appNameFor, earnFor } from './earn'

const app = (name: string) =>
  ({
    id: 1,
    name,
    description: '',
    url: 'https://app.example',
    iconUrl: '',
    chainIds: ['1'],
    tags: [],
    features: [],
  }) as unknown as SafeApp

describe('earn', () => {
  it('lists Aave, Lido and Kiln first, then three more open to everyone', () => {
    expect(EARN_SHELF.map((item) => item.id)).toEqual([
      'aave-usdc',
      'lido-steth',
      'kiln-eth',
      'spark-savings',
      'compound-usdc',
      'etherfi',
    ])
    expect(EARN_SHELF.every((item) => item.access === 'all' && !item.kyc)).toBe(true)
  })

  it('finds the opportunity for a listed app', () => {
    expect(earnFor(toRow(app('Lido Staking')))?.id).toBe('lido-steth')
  })

  it('finds nothing for other apps or a custom app with the same name', () => {
    expect(earnFor(toRow(app('Uniswap')))).toBeUndefined()
    expect(earnFor(toRow(app('Aave v3'), true))).toBeUndefined()
  })

  it('only offers opportunities open to every plan without KYC', () => {
    expect(EARN_OPTIONS.every((item) => item.access === 'all' && !item.kyc)).toBe(true)
  })

  it('names the app behind an opportunity', () => {
    expect(appNameFor('kiln-eth')).toBe('Kiln')
    expect(appNameFor('spark-savings')).toBeUndefined()
  })
})
