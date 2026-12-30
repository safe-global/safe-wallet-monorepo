import type * as ReactModule from 'react'
import type * as ReactNativeModule from 'react-native'
import type { Mock } from 'vitest'
import type { SessionTypes } from '@walletconnect/types'
import { renderWithStore, createTestStore, fireEvent, act } from '@/src/tests/test-utils'
import { removeSession } from '../../store/walletKitSlice'
import { ConnectedDappsScreen } from '../ConnectedDappsScreen'

const mockDisconnect = vi.fn()
let mockBusyTopic: string | null = null
vi.mock('../../hooks/useDisconnectSession', () => ({
  useDisconnectSession: () => ({ disconnect: mockDisconnect, busyTopic: mockBusyTopic }),
}))

// One fake swipeable handle per row (keyed by topic) so tests can assert which row got closed
// when another one swipes open.
const mockSwipeHandles: Record<string, { close: Mock }> = {}

// Stub the row: expose a menu-disconnect trigger, a swipe trigger, and a swipe-open-drag trigger,
// so the screen's selection + single-open-swipe wiring is observable without the native menu /
// swipe gesture internals. The first two route through onRequestDisconnect, mirroring the real
// row; onSwipeCleanup fires on unmount with the row's handle, also mirroring the real row.
vi.mock('../ConnectedDappRow', async () => {
  const react = await vi.importActual<typeof ReactModule>('react')
  const { Text } = await vi.importActual<typeof ReactNativeModule>('react-native')
  return {
    ConnectedDappRow: ({
      session,
      onRequestDisconnect,
      onSwipeOpenStart,
      onSwipeCleanup,
    }: {
      session: { topic: string; peer: { metadata: { name: string } } }
      onRequestDisconnect: (s: unknown) => void
      onSwipeOpenStart?: (methods: { close: () => void }) => void
      onSwipeCleanup?: (methods: { close: () => void }) => void
    }) => {
      mockSwipeHandles[session.topic] ??= { close: vi.fn() }
      const handle = mockSwipeHandles[session.topic]
      react.useEffect(() => () => onSwipeCleanup?.(handle), [onSwipeCleanup, handle])
      return (
        <>
          <Text testID={`row-menu-${session.topic}`} onPress={() => onRequestDisconnect(session)}>
            {session.peer.metadata.name}
          </Text>
          <Text testID={`row-swipe-${session.topic}`} onPress={() => onRequestDisconnect(session)}>
            swipe
          </Text>
          <Text testID={`row-open-${session.topic}`} onPress={() => onSwipeOpenStart?.(handle)}>
            open
          </Text>
        </>
      )
    },
  }
})

// Stub the confirm sheet: render the pending dApp name + an inline confirm trigger.
vi.mock('../DisconnectConfirmModal', async () => {
  const { Text, View } = await vi.importActual<typeof ReactNativeModule>('react-native')
  return {
    DisconnectConfirmModal: ({ dapp, onConfirm }: { dapp: { name: string } | null; onConfirm: () => void }) =>
      dapp ? (
        <View testID="confirm-modal">
          <Text>{`confirm:${dapp.name}`}</Text>
          <Text testID="confirm-action" onPress={onConfirm}>
            confirm
          </Text>
        </View>
      ) : null,
  }
})

const session = (topic: string, name: string): SessionTypes.Struct =>
  ({ topic, peer: { metadata: { name, url: `https://${name}.test`, icons: [] } } }) as unknown as SessionTypes.Struct

const storeWith = (sessions: SessionTypes.Struct[]) =>
  createTestStore({
    walletKit: {
      sessions: Object.fromEntries(sessions.map((s) => [s.topic, s])),
      verifyByTopic: {},
      pending: [],
      outstandingRequests: {},
    },
  } as never)

describe('ConnectedDappsScreen', () => {
  beforeEach(() => {
    mockDisconnect.mockReset().mockResolvedValue(true)
    mockBusyTopic = null
    Object.values(mockSwipeHandles).forEach((handle) => handle.close.mockClear())
  })

  it('renders the title and the empty state when there are no sessions', () => {
    const { getByText } = renderWithStore(<ConnectedDappsScreen />, storeWith([]))
    expect(getByText('Connected apps')).toBeTruthy()
    expect(getByText('No connected apps.')).toBeTruthy()
  })

  it('renders a row per connected dApp', () => {
    const { getByTestId } = renderWithStore(
      <ConnectedDappsScreen />,
      storeWith([session('t1', 'Uniswap'), session('t2', 'Aave')]),
    )
    expect(getByTestId('row-menu-t1')).toBeTruthy()
    expect(getByTestId('row-menu-t2')).toBeTruthy()
  })

  it('opens the confirm sheet from the menu and disconnects the selected dApp', async () => {
    const { getByTestId, getByText, queryByTestId } = renderWithStore(
      <ConnectedDappsScreen />,
      storeWith([session('t1', 'Uniswap')]),
    )

    expect(queryByTestId('confirm-modal')).toBeNull()

    fireEvent.press(getByTestId('row-menu-t1'))
    expect(getByText('confirm:Uniswap')).toBeTruthy()

    await act(async () => {
      fireEvent.press(getByTestId('confirm-action'))
    })
    expect(mockDisconnect).toHaveBeenCalledWith('t1', 'Uniswap')
    // Sheet closes once the disconnect succeeds.
    expect(queryByTestId('confirm-modal')).toBeNull()
  })

  it('keeps the confirm sheet open when the disconnect fails', async () => {
    mockDisconnect.mockResolvedValue(false)
    const { getByTestId, queryByTestId } = renderWithStore(
      <ConnectedDappsScreen />,
      storeWith([session('t1', 'Uniswap')]),
    )

    fireEvent.press(getByTestId('row-menu-t1'))

    await act(async () => {
      fireEvent.press(getByTestId('confirm-action'))
    })
    expect(queryByTestId('confirm-modal')).toBeTruthy()
  })

  it('opens the confirm sheet from the swipe trash action', () => {
    const { getByTestId, getByText } = renderWithStore(<ConnectedDappsScreen />, storeWith([session('t1', 'Uniswap')]))

    fireEvent.press(getByTestId('row-swipe-t1'))
    expect(getByText('confirm:Uniswap')).toBeTruthy()
  })

  it('closes the previously swiped row when another row starts to swipe open', () => {
    const { getByTestId } = renderWithStore(
      <ConnectedDappsScreen />,
      storeWith([session('t1', 'Uniswap'), session('t2', 'Aave')]),
    )

    fireEvent.press(getByTestId('row-open-t1'))
    expect(mockSwipeHandles['t1'].close).not.toHaveBeenCalled()

    // A second drag on the same row must not close it.
    fireEvent.press(getByTestId('row-open-t1'))
    expect(mockSwipeHandles['t1'].close).not.toHaveBeenCalled()

    // Swiping another row closes the first, leaving a single open row.
    fireEvent.press(getByTestId('row-open-t2'))
    expect(mockSwipeHandles['t1'].close).toHaveBeenCalledTimes(1)
    expect(mockSwipeHandles['t2'].close).not.toHaveBeenCalled()
  })

  it('drops the tracked swipeable when its row unmounts, so a stale handle is never closed', () => {
    const store = storeWith([session('t1', 'Uniswap'), session('t2', 'Aave')])
    const { getByTestId } = renderWithStore(<ConnectedDappsScreen />, store)

    // Swipe t1 open, then remove its session (e.g. the dApp disconnected) so the row unmounts.
    fireEvent.press(getByTestId('row-open-t1'))
    act(() => {
      store.dispatch(removeSession('t1'))
    })

    // Swiping t2 open must not close the unmounted t1 swipeable.
    fireEvent.press(getByTestId('row-open-t2'))
    expect(mockSwipeHandles['t1'].close).not.toHaveBeenCalled()
  })
})
