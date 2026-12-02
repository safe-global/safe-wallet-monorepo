import { act, render, screen } from '@/tests/test-utils'
import { createQueueDrawerBridge, QueueDrawerContext } from '../../SpaceQueueTable/queueNavigation'
import QueueTxDrawerHost from '../QueueTxDrawerHost'

const mockDrawer = jest.fn()
jest.mock('..', () => ({
  __esModule: true,
  default: (props: { txId?: string }) => {
    mockDrawer(props)
    return <div data-testid="drawer">{props.txId ?? 'closed'}</div>
  },
}))

const pathname = '/spaces/transactions'

describe('QueueTxDrawerHost', () => {
  beforeEach(() => jest.clearAllMocks())

  it('mounts no drawer until a transaction is opened', () => {
    const bridge = createQueueDrawerBridge()
    render(
      <QueueDrawerContext.Provider value={bridge}>
        <QueueTxDrawerHost spaceId="5" />
      </QueueDrawerContext.Provider>,
      { routerProps: { pathname, query: { spaceId: '5' } } },
    )

    expect(screen.queryByTestId('drawer')).not.toBeInTheDocument()
  })

  it('renders the drawer for the transaction in the URL and marks its row', async () => {
    const bridge = createQueueDrawerBridge()
    render(
      <QueueDrawerContext.Provider value={bridge}>
        <QueueTxDrawerHost spaceId="5" />
      </QueueDrawerContext.Provider>,
      {
        routerProps: { pathname, query: { spaceId: '5', tx: 'tx1' } },
      },
    )

    expect(await screen.findByTestId('drawer')).toHaveTextContent('tx1')
    expect(bridge.active.isActive('tx1')).toBe(true)
  })

  it('lets the rows open a transaction through the bridge', async () => {
    const replace = jest.fn()
    const bridge = createQueueDrawerBridge()
    render(
      <QueueDrawerContext.Provider value={bridge}>
        <QueueTxDrawerHost spaceId="5" />
      </QueueDrawerContext.Provider>,
      {
        routerProps: { pathname, query: { spaceId: '5' }, replace },
      },
    )

    act(() => bridge.openTx('tx2'))

    expect(replace).toHaveBeenCalledWith({ pathname, query: { spaceId: '5', tx: 'tx2' } }, undefined, {
      shallow: true,
      scroll: false,
    })
  })

  it('drops a reveal still waiting for the table while no transaction is open', () => {
    const bridge = createQueueDrawerBridge()
    bridge.reveal({ safeAddress: '0x1', chainId: '1', nonce: 1 }, 'tx1')
    render(
      <QueueDrawerContext.Provider value={bridge}>
        <QueueTxDrawerHost spaceId="5" />
      </QueueDrawerContext.Provider>,
      { routerProps: { pathname, query: { spaceId: '5' } } },
    )
    const reveal = jest.fn()

    bridge.setRevealer(reveal)

    expect(reveal).not.toHaveBeenCalled()
  })
})
