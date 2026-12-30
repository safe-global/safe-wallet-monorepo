import type * as ReactModule from 'react'
import type * as ReactNativeModule from 'react-native'
import type React from 'react'
import { fireEvent } from '@testing-library/react-native'
import { render } from '@/src/tests/test-utils'
import { DisconnectConfirmModal } from '../DisconnectConfirmModal'

// Local mock: gate children on imperative present()/dismiss() (so the closed case renders
// nothing) and skip the backdrop/background, which the global mock can't satisfy here.
vi.mock('@gorhom/bottom-sheet', async () => {
  const react = await vi.importActual<typeof ReactModule>('react')
  const { View } = await vi.importActual<typeof ReactNativeModule>('react-native')
  const BottomSheetModal = react.forwardRef(({ children }: { children: React.ReactNode }, ref: React.Ref<unknown>) => {
    const [open, setOpen] = react.useState(false)
    react.useImperativeHandle(ref, () => ({ present: () => setOpen(true), dismiss: () => setOpen(false) }))
    return open ? <View>{children}</View> : null
  })
  return {
    default: View,
    BottomSheetModal,
    BottomSheetModalProvider: View,
    BottomSheetView: View,
    useBottomSheet: () => ({ close: vi.fn() }),
  }
})

describe('DisconnectConfirmModal', () => {
  it('shows the title, dApp name, and confirms via the Disconnect button', () => {
    const onConfirm = vi.fn()
    const { getByText, getByTestId } = render(
      <DisconnectConfirmModal dapp={{ name: 'Uniswap' }} onConfirm={onConfirm} onClose={vi.fn()} />,
    )

    expect(getByText('Disconnect app?')).toBeTruthy()
    expect(getByText('Uniswap')).toBeTruthy()

    fireEvent.press(getByTestId('disconnect-confirm-button'))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('stays closed when no dApp is selected', () => {
    const { queryByTestId } = render(<DisconnectConfirmModal dapp={null} onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(queryByTestId('disconnect-confirm-modal')).toBeNull()
  })

  it('shows the busy label on the confirm action while disconnecting', () => {
    const { getByText, queryByText } = render(
      <DisconnectConfirmModal dapp={{ name: 'Uniswap' }} isBusy onConfirm={vi.fn()} onClose={vi.fn()} />,
    )
    expect(getByText('Disconnecting')).toBeTruthy()
    expect(queryByText('Disconnect')).toBeNull()
  })

  it('updates the shown dApp when the target changes without closing first', () => {
    const { getByText, queryByText, rerender } = render(
      <DisconnectConfirmModal dapp={{ name: 'Uniswap' }} onConfirm={vi.fn()} onClose={vi.fn()} />,
    )
    expect(getByText('Uniswap')).toBeTruthy()

    rerender(<DisconnectConfirmModal dapp={{ name: 'Aave' }} onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(getByText('Aave')).toBeTruthy()
    expect(queryByText('Uniswap')).toBeNull()
  })
})
