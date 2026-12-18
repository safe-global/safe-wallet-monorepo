import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import {
  buildRows,
  findShared,
  groupApps,
  jobOf,
  pickFeatured,
  shareParam,
  toRow,
  type AppRow,
  type AppsGroupBy,
} from './catalogue'

const app = (id: number, name: string, overrides: Partial<SafeApp> = {}): SafeApp =>
  ({
    id,
    name,
    url: `https://${id}.example`,
    iconUrl: '',
    description: `${name} description`,
    chainIds: ['1'],
    tags: [],
    features: [],
    socialProfiles: [],
    developerWebsite: '',
    accessControl: { type: 'NO_RESTRICTIONS' },
    ...overrides,
  }) as unknown as SafeApp

const AAVE = app(1, 'Aave v3', { chainIds: ['1', '137'] })
const COW = app(58, 'CowSwap', { features: ['BATCHED_TRANSACTIONS'] as SafeApp['features'] })
const BUILDER = app(24, 'Transaction Builder')
const UNKNOWN = app(99, 'Mystery app', { chainIds: ['100'] })
const CUSTOM = app(-1, 'My app')

const rows = (overrides: Partial<Parameters<typeof buildRows>[0]> = {}) =>
  buildRows({
    filteredApps: [AAVE, COW, BUILDER, UNKNOWN],
    customApps: [CUSTOM],
    query: '',
    categories: [],
    batchOnly: false,
    ...overrides,
  })

const group = (list: AppRow[], groupBy: AppsGroupBy, pinned: number[] = []) =>
  groupApps(list, groupBy, {
    pinnedIds: new Set(pinned),
    jobTitle: (job) => job,
    chainName: (id) => `chain ${id}`,
    currentChainId: '1',
    titles: { pinned: 'Bookmarked', custom: 'Custom apps' },
  })

const names = (list: AppRow[]) => list.map((row) => row.name)

describe('jobOf', () => {
  it('uses the profile first, then the tags', () => {
    expect(jobOf(AAVE)).toBe('grow')
    expect(jobOf(app(5, 'Unlisted', { tags: ['DAO Tooling'] }))).toBe('govern')
    expect(jobOf(UNKNOWN)).toBe('more')
  })
})

describe('buildRows', () => {
  it('lists remote apps, then custom apps', () => {
    expect(names(rows())).toEqual(['Aave v3', 'CowSwap', 'Transaction Builder', 'Mystery app', 'My app'])
  })

  it('searches custom apps by name and description', () => {
    expect(names(rows({ filteredApps: [], query: 'my' }))).toEqual(['My app'])
    expect(names(rows({ filteredApps: [], query: 'swap' }))).toEqual([])
  })

  it('hides custom apps that miss the batch or category filter', () => {
    expect(names(rows({ filteredApps: [COW], batchOnly: true }))).toEqual(['CowSwap'])
    expect(names(rows({ filteredApps: [], categories: ['DeFi'] }))).toEqual([])
  })
})

describe('groupApps', () => {
  it('groups apps by job and puts custom apps last', () => {
    const groups = group(rows(), 'job')
    expect(groups.map((item) => item.key)).toEqual(['grow', 'trade', 'build', 'more', 'custom'])
    expect(names(groups[0].rows)).toEqual(['Aave v3'])
    expect(names(groups[1].rows)).toEqual(['CowSwap'])
  })

  it('orders apps by users within a group', () => {
    const groups = group(rows({ filteredApps: [BUILDER, app(36, 'Drain Account')] }), 'job')
    expect(names(groups.find((item) => item.key === 'build')?.rows ?? [])).toEqual([
      'Transaction Builder',
      'Drain Account',
    ])
  })

  it('lists an app under every network it runs on, current network first', () => {
    const groups = group(rows({ customApps: [] }), 'network')
    expect(groups[0].key).toBe('chain-1')
    expect(names(groups.find((item) => item.key === 'chain-137')?.rows ?? [])).toEqual(['Aave v3'])
  })

  it('moves bookmarked apps out of their group and to the top', () => {
    const groups = group(rows(), 'job', [58])
    expect(groups[0].key).toBe('pinned')
    expect(names(groups[0].rows)).toEqual(['CowSwap'])
    expect(groups.slice(1).flatMap((item) => names(item.rows))).not.toContain('CowSwap')
  })

  it('keeps bookmarks on top when grouped by network', () => {
    const groups = group(rows({ customApps: [] }), 'network', [58])
    expect(groups[0].key).toBe('pinned')
    expect(groups[1].key).toBe('chain-1')
  })
})

describe('pickFeatured', () => {
  it('puts Safe apps before featured partners and stops at three', () => {
    const partner = (id: number, name: string) => app(id, name, { featured: true } as Partial<SafeApp>)
    const picked = pickFeatured([partner(26, 'Curve'), AAVE, BUILDER, app(33, 'CSV Airdrop'), partner(10, 'Idle')])
    expect(picked.map(({ row, source }) => `${row.name}:${source}`)).toEqual([
      'Transaction Builder:safe',
      'CSV Airdrop:safe',
      'Curve:partner',
    ])
  })

  it('returns nothing when no app qualifies', () => {
    expect(pickFeatured([AAVE, COW])).toEqual([])
  })
})

describe('share links', () => {
  it('shares listed apps by id and custom apps by URL', () => {
    expect(shareParam(toRow(BUILDER))).toBe('24')
    expect(shareParam(toRow(CUSTOM, true))).toBe('https://-1.example')
  })

  it('finds the shared app by id or URL', () => {
    const list = [toRow(AAVE), toRow(BUILDER), toRow(CUSTOM, true)]
    expect(findShared(list, '24')?.name).toBe('Transaction Builder')
    expect(findShared(list, 'https://-1.example')?.name).toBe('My app')
    expect(findShared(list, '-1')).toBeUndefined()
    expect(findShared(list, '999')).toBeUndefined()
  })
})
