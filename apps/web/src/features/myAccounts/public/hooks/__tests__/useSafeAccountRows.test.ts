import type { SafeOverview } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import type { MultiChainSafeItem } from '@safe-global/views/hooks/safes/types'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import {
  buildAccountGroups,
  compareGroups,
  overviewKey,
  type AccountGroup,
  type SafeSortKeys,
} from '../useSafeAccountRows'

const group = (sort: Partial<SafeSortKeys>, address = '0x0'): AccountGroup =>
  ({
    parent: { address } as AccountGroup['parent'],
    children: [],
    sort: { name: '', threshold: null, owners: null, networks: '', workspaces: 0, ...sort },
  }) as AccountGroup

describe('compareGroups', () => {
  it('sorts by name ascending and descending', () => {
    const a = group({ name: 'alpha' })
    const b = group({ name: 'bravo' })

    expect(compareGroups(a, b, 'name', 'asc')).toBeLessThan(0)
    expect(compareGroups(a, b, 'name', 'desc')).toBeGreaterThan(0)
  })

  it('sends empty names to the end regardless of sort direction', () => {
    const named = group({ name: 'zulu' })
    const empty = group({ name: '' })

    expect(compareGroups(named, empty, 'name', 'asc')).toBeLessThan(0)
    // Even descending, the empty name stays last
    expect(compareGroups(named, empty, 'name', 'desc')).toBeLessThan(0)
  })

  it('keeps named accounts above unnamed ones in both directions', () => {
    const named = group({ name: 'zulu' }, '0xaaa')
    const unnamed = group({ name: '' }, '0x111')

    expect(compareGroups(named, unnamed, 'name', 'asc')).toBeLessThan(0)
    expect(compareGroups(named, unnamed, 'name', 'desc')).toBeLessThan(0)
  })

  it('sorts unnamed accounts by address, reversing with the sort direction', () => {
    const bbb = group({ name: '' }, '0xBBB')
    const aaa = group({ name: '' }, '0xaaa')

    // Ascending: 0xaaa before 0xbbb (case-insensitively)
    expect(compareGroups(aaa, bbb, 'name', 'asc')).toBeLessThan(0)
    // Descending toggles the order — an all-unnamed list actually reverses
    expect(compareGroups(aaa, bbb, 'name', 'desc')).toBeGreaterThan(0)
  })

  it('breaks equal-name ties by address', () => {
    const a = group({ name: 'safe' }, '0xaaa')
    const b = group({ name: 'safe' }, '0xbbb')

    expect(compareGroups(a, b, 'name', 'asc')).toBeLessThan(0)
    expect(compareGroups(a, b, 'name', 'desc')).toBeGreaterThan(0)
  })

  it('sorts numeric columns and pushes null values to the end', () => {
    const low = group({ threshold: 2 })
    const high = group({ threshold: 5 })
    const unknown = group({ threshold: null })

    expect(compareGroups(low, high, 'threshold', 'asc')).toBeLessThan(0)
    expect(compareGroups(high, low, 'threshold', 'asc')).toBeGreaterThan(0)
    expect(compareGroups(low, unknown, 'threshold', 'asc')).toBeLessThan(0)
    // null stays last even descending
    expect(compareGroups(low, unknown, 'threshold', 'desc')).toBeLessThan(0)
  })

  it('breaks threshold ties by owner count (2/3 before 2/15)', () => {
    const small = group({ threshold: 2, owners: 3 })
    const large = group({ threshold: 2, owners: 15 })

    expect(compareGroups(small, large, 'threshold', 'asc')).toBeLessThan(0)
    expect(compareGroups(small, large, 'threshold', 'desc')).toBeGreaterThan(0)
  })

  it('sorts the networks column by chain identity, not by chain count', () => {
    const eth = group({ networks: 'ethereum' })
    const pol = group({ networks: 'polygon' })
    const unknown = group({ networks: '' })

    expect(compareGroups(eth, pol, 'networks', 'asc')).toBeLessThan(0)
    expect(compareGroups(eth, pol, 'networks', 'desc')).toBeGreaterThan(0)
    // A safe on no known chain sinks to the bottom in both directions
    expect(compareGroups(eth, unknown, 'networks', 'asc')).toBeLessThan(0)
    expect(compareGroups(eth, unknown, 'networks', 'desc')).toBeLessThan(0)
  })

  it('sorts the workspaces column by count', () => {
    const few = group({ workspaces: 0 })
    const many = group({ workspaces: 3 })

    expect(compareGroups(few, many, 'workspaces', 'asc')).toBeLessThan(0)
    expect(compareGroups(few, many, 'workspaces', 'desc')).toBeGreaterThan(0)
  })

  it('treats equal values as equal', () => {
    expect(compareGroups(group({ threshold: 3 }), group({ threshold: 3 }), 'threshold', 'asc')).toBe(0)
  })
})

describe('buildAccountGroups', () => {
  type Deps = Parameters<typeof buildAccountGroups>[1]
  const shared = { safeSpaces: {}, undeployedSafes: {}, chainMap: {}, getHref: () => '/home' }

  const overview = (chainId: string, address: string, fiatTotal: string) =>
    ({
      chainId,
      address: { value: address },
      fiatTotal,
      queued: 0,
      threshold: 1,
      owners: [{ value: fakerChecksummedAddress() }],
    }) as unknown as SafeOverview

  const makeDeps = (overviews: SafeOverview[] = [], overrides: Partial<Deps> = {}): Deps => ({
    overviewByKey: new Map(overviews.map((o) => [overviewKey(o.chainId, o.address.value), o])),
    ...shared,
    ...overrides,
  })

  const single = safeItemBuilder().with({ chainId: '1' }).build()
  const other = safeItemBuilder().with({ chainId: '1' }).build()
  const multiAddress = fakerChecksummedAddress()
  const multi: MultiChainSafeItem = {
    address: multiAddress,
    isPinned: false,
    lastVisited: 0,
    name: undefined,
    safes: [
      safeItemBuilder().with({ chainId: '1', address: multiAddress }).build(),
      safeItemBuilder().with({ chainId: '137', address: multiAddress }).build(),
    ],
  }
  const items = [single, other, multi]

  it('keeps a group when only another Safe gets its overview', () => {
    const first = buildAccountGroups(items, makeDeps())
    const next = buildAccountGroups(items, makeDeps([overview('1', other.address, '5')]), first.cache)

    expect(next.groups[0]).toBe(first.groups[0])
    expect(next.groups[2]).toBe(first.groups[2])
    expect(next.groups[1]).not.toBe(first.groups[1])
    expect(next.groups[1].parent.balance).toBe('5')
    expect(next.groups[1].parent.threshold).toBe(1)
  })

  it('rebuilds a multi-chain group when one of its chains gets an overview', () => {
    const first = buildAccountGroups(items, makeDeps())
    const next = buildAccountGroups(items, makeDeps([overview('137', multiAddress, '7')]), first.cache)

    expect(next.groups[2]).not.toBe(first.groups[2])
    expect(next.groups[2].parent.balance).toBe('7')
  })

  it('rebuilds every group when a shared input changes', () => {
    const first = buildAccountGroups(items, makeDeps())
    const next = buildAccountGroups(items, makeDeps([], { walletAddress: fakerChecksummedAddress() }), first.cache)

    next.groups.forEach((group, i) => expect(group).not.toBe(first.groups[i]))
  })

  it('rebuilds a group when its item is replaced', () => {
    const first = buildAccountGroups(items, makeDeps())
    const renamed = { ...single, name: 'Renamed' }
    const next = buildAccountGroups([renamed, other, multi], makeDeps(), first.cache)

    expect(next.groups[0]).not.toBe(first.groups[0])
    expect(next.groups[0].parent.displayName).toBe('Renamed')
    expect(next.groups[1]).toBe(first.groups[1])
  })
})
