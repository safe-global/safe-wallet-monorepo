import { faker } from '@faker-js/faker'
import { createElement, type ReactNode } from 'react'
import { act, renderHook } from '@/tests/test-utils'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import type { SpaceTransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import { getChainKey } from './queueGroups'
import type { QueueListItem } from './queueList'
import {
  createActiveStore,
  createHighlightStore,
  createQueueDrawerBridge,
  findTargetIndex,
  QueueNavigationContext,
  QueueDrawerProvider,
  useIsRowActive,
  useQueueDrawerHost,
  useQueueDrawerRows,
  useQueueDrawerTable,
} from './queueNavigation'

const safeAddress = checksumAddress(faker.finance.ethereumAddress())
const chainId = '1'

const row = (nonce: number, status: QueueStatus): QueueListItem => ({
  kind: 'transaction',
  key: faker.string.uuid(),
  scopeKey: getChainKey(safeAddress, chainId),
  safeAddress,
  chainId,
  item: {
    type: 'TRANSACTION',
    conflictType: 'None',
    transaction: { id: faker.string.uuid(), executionInfo: { type: 'MULTISIG', nonce } },
  } as SpaceTransactionQueuedItem,
  status,
  canReject: true,
})

describe('findTargetIndex', () => {
  const items = [row(3, 'waiting'), row(3, 'sign'), row(3, 'execute'), row(4, 'blocked')]

  it('prefers the option in the status asked for', () => {
    expect(findTargetIndex(items, { safeAddress, chainId, nonce: 3, status: 'sign' })).toBe(1)
    expect(findTargetIndex(items, { safeAddress, chainId, nonce: 3, status: 'execute' })).toBe(2)
  })

  it('falls back to the first option', () => {
    expect(findTargetIndex(items, { safeAddress, chainId, nonce: 3, status: 'blocked' })).toBe(0)
    expect(findTargetIndex(items, { safeAddress, chainId, nonce: 3 })).toBe(0)
  })

  it('finds nothing on another chain', () => {
    expect(findTargetIndex(items, { safeAddress, chainId: '137', nonce: 3 })).toBe(-1)
  })
})

describe('createActiveStore', () => {
  it('tells only the subscribers when the active row changes', () => {
    const active = createActiveStore()
    const listener = jest.fn()
    active.subscribe(listener)

    active.set('a')
    active.set('a')

    expect(active.isActive('a')).toBe(true)
    expect(active.isActive('b')).toBe(false)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('useIsRowActive', () => {
  const wrapper = (active?: ReturnType<typeof createActiveStore>) =>
    function Wrapper({ children }: { children: ReactNode }) {
      return createElement(
        QueueNavigationContext.Provider,
        { value: { goTo: jest.fn(), highlights: createHighlightStore(), active } },
        children,
      )
    }

  it('follows the active row', () => {
    const active = createActiveStore()
    const { result } = renderHook(() => useIsRowActive('a'), { wrapper: wrapper(active) })

    expect(result.current).toBe(false)
    act(() => active.set('a'))
    expect(result.current).toBe(true)
    act(() => active.set('b'))
    expect(result.current).toBe(false)
  })

  it('is never active without a drawer', () => {
    const { result } = renderHook(() => useIsRowActive('a'), { wrapper: wrapper() })

    expect(result.current).toBe(false)
  })
})

describe('createQueueDrawerBridge', () => {
  const txRow = (nonce: number) => row(nonce, 'waiting') as Extract<QueueListItem, { kind: 'transaction' }>
  const target = { safeAddress, chainId, nonce: 3 }

  it('opens through what the host sets, and nothing before or after it unregisters', () => {
    const bridge = createQueueDrawerBridge()
    const open = jest.fn()

    bridge.openTx('a')
    const unregister = bridge.setOpener(open)
    bridge.openTx('b')
    unregister()
    bridge.openTx('c')

    expect(open.mock.calls).toEqual([['b']])
  })

  it('keeps a newer opener when an older one unregisters', () => {
    const bridge = createQueueDrawerBridge()
    const older = jest.fn()
    const newer = jest.fn()

    const unregisterOlder = bridge.setOpener(older)
    bridge.setOpener(newer)
    unregisterOlder()
    bridge.openTx('a')

    expect(newer).toHaveBeenCalledWith('a')
    expect(older).not.toHaveBeenCalled()
  })

  it('reveals through the table, and replays the last reveal asked for before the table mounted', () => {
    const bridge = createQueueDrawerBridge()
    const reveal = jest.fn()

    bridge.reveal(target, 'a')
    bridge.reveal(target, 'b')
    const unregister = bridge.setRevealer(reveal)
    bridge.reveal(target, 'c')
    unregister()

    expect(reveal.mock.calls).toEqual([
      [target, 'b'],
      [target, 'c'],
    ])
  })

  it('replays a pending reveal only once', () => {
    const bridge = createQueueDrawerBridge()
    const first = jest.fn()
    const second = jest.fn()

    bridge.reveal(target, 'a')
    bridge.setRevealer(first)()
    bridge.setRevealer(second)

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })

  it('tells the drawer when the rows the table shows change, not when they are the same', () => {
    const bridge = createQueueDrawerBridge()
    const listener = jest.fn()
    bridge.subscribeVisible(listener)
    const [a, b] = [txRow(1), txRow(2)]

    bridge.setVisible([a, b])
    bridge.setVisible([a, b])
    bridge.setVisible([b])

    expect(bridge.getVisibleIds()).toEqual([b.item.transaction.id])
    expect(bridge.getVisible()).toEqual([b])
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('tells the drawer when a row changes though the ids stay the same', () => {
    const bridge = createQueueDrawerBridge()
    const listener = jest.fn()
    bridge.subscribeVisible(listener)
    const a = txRow(1)
    const signed = { ...a, status: 'execute' as const }

    bridge.setVisible([a])
    bridge.setVisible([signed])

    expect(bridge.getVisible()).toEqual([signed])
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('drops a pending reveal once the drawer closes', () => {
    const bridge = createQueueDrawerBridge()
    const reveal = jest.fn()

    bridge.reveal(target, 'a')
    bridge.cancelReveal()
    bridge.setRevealer(reveal)

    expect(reveal).not.toHaveBeenCalled()
  })

  it('empties the rows once the table goes, but not when newer rows replace them', async () => {
    const bridge = createQueueDrawerBridge()
    const [a, b] = [txRow(1), txRow(2)]

    const cleanupA = bridge.setVisible([a])
    cleanupA()
    bridge.setVisible([b])
    await Promise.resolve()
    expect(bridge.getVisibleIds()).toEqual([b.item.transaction.id])

    const cleanupB = bridge.setVisible([b])
    cleanupB()
    await Promise.resolve()
    expect(bridge.getVisibleIds()).toEqual([])
  })
})

describe('QueueDrawerProvider', () => {
  type Sides = { items: QueueListItem[]; txId?: string; openTx: jest.Mock }
  const useBothSides = ({ items, txId, openTx }: Sides) => {
    const goTo = jest.fn()
    useQueueDrawerHost(txId, openTx)
    return { table: useQueueDrawerTable(items, goTo), drawer: useQueueDrawerRows(), goTo }
  }

  it('links the table, the host and the drawer through one bridge', () => {
    const items = [row(1, 'sign'), row(2, 'sign')]
    const openTx = jest.fn()
    const wrapper = ({ children }: { children: ReactNode }) => createElement(QueueDrawerProvider, null, children)
    const { result, rerender } = renderHook(useBothSides, { wrapper, initialProps: { items, openTx } as Sides })

    result.current.table?.openTx('tx1')
    expect(openTx).toHaveBeenCalledWith('tx1')
    expect(result.current.drawer.visibleRows).toEqual(items)

    rerender({ items, openTx, txId: 'tx1' })
    expect(result.current.table?.active.isActive('tx1')).toBe(true)

    act(() => result.current.drawer.reveal({ safeAddress, chainId, nonce: 2 }, 'tx2'))
    expect(result.current.goTo).toHaveBeenCalledWith({ safeAddress, chainId, nonce: 2 }, { quiet: true, txId: 'tx2' })
  })

  it('keeps the table working without a drawer: rows have nothing to open', () => {
    const { result } = renderHook(() => useQueueDrawerTable([row(1, 'sign')], jest.fn()))

    expect(result.current).toBeUndefined()
  })

  it('says what is missing when the drawer side is used outside the provider', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useQueueDrawerRows())).toThrow('within a QueueDrawerProvider')
    consoleError.mockRestore()
  })
})
