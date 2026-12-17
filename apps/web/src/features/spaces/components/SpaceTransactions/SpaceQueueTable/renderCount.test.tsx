import { faker } from '@faker-js/faker'
import { memo, useContext, useState, type ReactNode } from 'react'
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime'
import type { NextRouter } from 'next/router'
import type { SpaceTransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { ScopedTxFlowOpenerContext as mockScopedTxFlowOpenerContext } from '@/components/tx-flow/safe-scope/ScopedTxFlowOpener'
import { executionInfoBuilder, safeTxSummaryBuilder } from '@/tests/builders/safeTx'
import { act, render, screen } from '@/tests/test-utils'
import QueueTxDrawerHost from '../QueueTxDrawer/QueueTxDrawerHost'
import {
  createQueueDrawerBridge,
  QueueDrawerContext,
  useIsRowActive as mockUseIsRowActive,
  useQueueGoTo as mockUseQueueGoTo,
  useQueueOpenTx as mockUseQueueOpenTx,
  useRowHighlight as mockUseRowHighlight,
} from './queueNavigation'
import SpaceQueueTable from '.'

const mockRenders: Record<string, number> = {}

jest.mock('@safe-global/views/hooks/use-mobile', () => ({ useIsMobile: () => false }))
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [], loading: false }),
  useCurrentChain: () => undefined,
  useHasFeature: () => false,
  useChain: () => undefined,
}))
jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: (props: { children: ReactNode }) => <>{props.children}</>,
}))
jest.mock('@/hooks/useSafeDisplayName', () => ({ useSafeDisplayName: () => '' }))
jest.mock('../QueueTxDrawer', () => ({ __esModule: true, default: () => null }))
jest.mock('../SpaceQueueRow', () => ({
  __esModule: true,
  default: function CountingRow({ item }: { item: SpaceTransactionQueuedItem }) {
    mockUseQueueGoTo()
    mockUseRowHighlight(item.transaction.id)
    const openTx = mockUseQueueOpenTx()
    const active = mockUseIsRowActive(item.transaction.id)
    useContext(mockScopedTxFlowOpenerContext)
    mockRenders[item.transaction.id] = (mockRenders[item.transaction.id] ?? 0) + 1
    return (
      <tr data-testid="space-queue-row" aria-current={active || undefined}>
        <td>
          <button onClick={() => openTx?.(item.transaction.id)}>Open {item.transaction.id}</button>
        </td>
      </tr>
    )
  },
}))

const tx = (nonce: number): SpaceTransactionQueuedItem => ({
  type: 'TRANSACTION',
  conflictType: 'None',
  transaction: safeTxSummaryBuilder()
    .with({ txStatus: 'AWAITING_CONFIRMATIONS', executionInfo: executionInfoBuilder().with({ nonce }).build() })
    .build(),
  note: null,
})

const routerStub = (overrides: Pick<NextRouter, 'query' | 'push' | 'replace'>): NextRouter => ({
  route: '/spaces/transactions',
  pathname: '/spaces/transactions',
  asPath: '/',
  basePath: '',
  isReady: true,
  isFallback: false,
  isPreview: false,
  isLocaleDomain: false,
  reload: () => {},
  back: () => {},
  forward: () => {},
  prefetch: () => Promise.resolve(),
  beforePopState: () => {},
  events: { on: () => {}, off: () => {}, emit: () => {} },
  ...overrides,
})

/** Like Next's AppContainer: a new router object on every route change */
const NextLikeRouter = ({ children }: { children: ReactNode }) => {
  const [query, setQuery] = useState<NextRouter['query']>({ spaceId: '1' })
  const navigate: NextRouter['push'] = (url) => {
    if (typeof url === 'object' && url.query && typeof url.query === 'object') {
      setQuery(url.query as NextRouter['query'])
    }
    return Promise.resolve(true)
  }
  const router = routerStub({ query, push: navigate, replace: navigate })
  return <RouterContext.Provider value={router}>{children}</RouterContext.Provider>
}

const MemoTable = memo(SpaceQueueTable)

describe('row renders while the drawer opens and steps', () => {
  afterEach(() => {
    Object.keys(mockRenders).forEach((id) => delete mockRenders[id])
    jest.restoreAllMocks()
  })

  it('re-renders only the rows that become or stop being the open one, however the router changes', () => {
    jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ height: 56, width: 1240, top: 0, left: 0, right: 1240, bottom: 56, x: 0, y: 0 } as DOMRect)
    const items = Array.from({ length: 30 }, (_, index) => tx(index + 1))
    const sections = [
      { safeAddress: checksumAddress(faker.finance.ethereumAddress()), chains: [{ chainId: '1', items }] },
    ]
    const bridge = createQueueDrawerBridge()
    render(
      <NextLikeRouter>
        <QueueDrawerContext.Provider value={bridge}>
          <MemoTable sections={sections} groupBy="safe" />
        </QueueDrawerContext.Provider>
        <QueueDrawerContext.Provider value={bridge}>
          <QueueTxDrawerHost spaceId="1" />
        </QueueDrawerContext.Provider>
      </NextLikeRouter>,
    )
    const ids = items.map((item) => item.transaction.id)
    const changed = (before: Record<string, number>) => ids.filter((id) => mockRenders[id] !== before[id]).length

    let before = { ...mockRenders }
    act(() => screen.getByRole('button', { name: `Open ${ids[0]}` }).click())
    expect(changed(before)).toBe(1)

    before = { ...mockRenders }
    act(() => bridge.openTx(ids[1]))
    expect(changed(before)).toBe(2)

    before = { ...mockRenders }
    act(() => bridge.openTx(ids[2]))
    expect(changed(before)).toBe(2)
    expect(screen.getAllByTestId('space-queue-row').filter((row) => row.getAttribute('aria-current'))).toHaveLength(1)
  })
})
