import type * as ReactModule from 'react'
import type * as ReactNativeModule from 'react-native'
import type React from 'react'
import type { SessionTypes } from '@walletconnect/types'
import { render, fireEvent } from '@/src/tests/test-utils'
import { ConnectedDappRow } from '../ConnectedDappRow'

// ReanimatedSwipeable renders its primary child inline and exposes renderRightActions; render
// both so the trash action is queryable without driving a real gesture. Pressables stand in for
// the open-drag gesture (a 'left' drag reveals the right-side actions; 'right' reveals nothing).
vi.mock('react-native-gesture-handler/ReanimatedSwipeable', async () => {
  const react = await vi.importActual<typeof ReactModule>('react')
  const { View, Pressable } = await vi.importActual<typeof ReactNativeModule>('react-native')
  const Swipeable = react.forwardRef(
    (
      {
        children,
        renderRightActions,
        onSwipeableOpenStartDrag,
      }: {
        children: React.ReactNode
        renderRightActions?: () => React.ReactNode
        onSwipeableOpenStartDrag?: (direction: 'left' | 'right') => void
      },
      ref: React.Ref<unknown>,
    ) => {
      react.useImperativeHandle(ref, () => ({ close: vi.fn() }))
      return (
        <View>
          {children}
          {renderRightActions ? renderRightActions() : null}
          <Pressable testID="swipe-open-drag-left" onPress={() => onSwipeableOpenStartDrag?.('left')} />
          <Pressable testID="swipe-open-drag-right" onPress={() => onSwipeableOpenStartDrag?.('right')} />
        </View>
      )
    },
  )
  return { default: Swipeable, SwipeDirection: { LEFT: 'left', RIGHT: 'right' } }
})

// Stub the native menu: render the trigger plus a pressable per action so the disconnect action
// is selectable without the native menu internals.
vi.mock('@react-native-menu/menu', async () => {
  const { Pressable } = await vi.importActual<typeof ReactNativeModule>('react-native')
  return {
    MenuView: ({
      children,
      actions,
      onPressAction,
    }: {
      children: React.ReactNode
      actions: { id: string }[]
      onPressAction: (event: { nativeEvent: { event: string } }) => void
    }) => (
      <>
        {children}
        {actions.map((action) => (
          <Pressable
            key={action.id}
            testID={`menu-action-${action.id}`}
            onPress={() => onPressAction({ nativeEvent: { event: action.id } })}
          />
        ))}
      </>
    ),
  }
})

const session = (topic: string, name: string): SessionTypes.Struct =>
  ({ topic, peer: { metadata: { name, url: `https://${name}.test`, icons: [] } } }) as unknown as SessionTypes.Struct

describe('ConnectedDappRow', () => {
  it('renders the dApp name', () => {
    const { getByText } = render(<ConnectedDappRow session={session('t1', 'Uniswap')} onRequestDisconnect={vi.fn()} />)
    expect(getByText('Uniswap')).toBeTruthy()
  })

  it('requests disconnect from the overflow menu', () => {
    const onRequest = vi.fn()
    const { getByTestId } = render(
      <ConnectedDappRow session={session('t1', 'Uniswap')} onRequestDisconnect={onRequest} />,
    )

    fireEvent.press(getByTestId('menu-action-disconnect'))
    expect(onRequest).toHaveBeenCalledWith(expect.objectContaining({ topic: 't1' }))
  })

  it('requests disconnect from the swipe-left trash action', () => {
    const onRequest = vi.fn()
    const { getByTestId } = render(<ConnectedDappRow session={session('t2', 'Aave')} onRequestDisconnect={onRequest} />)
    fireEvent.press(getByTestId('connected-dapp-trash-t2'))
    expect(onRequest).toHaveBeenCalledWith(expect.objectContaining({ topic: 't2' }))
  })

  it('notifies onSwipeOpenStart with its swipeable handle when a left drag starts to reveal the trash', () => {
    const onSwipeOpenStart = vi.fn()
    const { getByTestId } = render(
      <ConnectedDappRow
        session={session('t3', 'Curve')}
        onRequestDisconnect={vi.fn()}
        onSwipeOpenStart={onSwipeOpenStart}
      />,
    )
    fireEvent.press(getByTestId('swipe-open-drag-left'))
    expect(onSwipeOpenStart).toHaveBeenCalledWith(expect.objectContaining({ close: expect.any(Function) }))
  })

  it('ignores a right drag — there are no left-side actions to reveal', () => {
    const onSwipeOpenStart = vi.fn()
    const { getByTestId } = render(
      <ConnectedDappRow
        session={session('t3', 'Curve')}
        onRequestDisconnect={vi.fn()}
        onSwipeOpenStart={onSwipeOpenStart}
      />,
    )
    fireEvent.press(getByTestId('swipe-open-drag-right'))
    expect(onSwipeOpenStart).not.toHaveBeenCalled()
  })

  it('notifies onSwipeCleanup with its swipeable handle when the row unmounts', () => {
    const onSwipeCleanup = vi.fn()
    const { unmount } = render(
      <ConnectedDappRow
        session={session('t4', 'Balancer')}
        onRequestDisconnect={vi.fn()}
        onSwipeCleanup={onSwipeCleanup}
      />,
    )

    expect(onSwipeCleanup).not.toHaveBeenCalled()
    unmount()
    expect(onSwipeCleanup).toHaveBeenCalledWith(expect.objectContaining({ close: expect.any(Function) }))
  })
})
