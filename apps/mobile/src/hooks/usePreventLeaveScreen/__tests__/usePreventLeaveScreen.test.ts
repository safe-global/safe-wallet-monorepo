import { renderHook } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'
import { usePreventLeaveScreen } from '../index'

// Capture usePreventRemove's args so the test can drive the leave callback.
let mockPreventArg: boolean | undefined
let mockPreventCb: ((options: { repeat: () => void }) => void) | undefined
jest.mock('expo-router/react-navigation', () => ({
  usePreventRemove: (prevent: boolean, cb: (options: { repeat: () => void }) => void) => {
    mockPreventArg = prevent
    mockPreventCb = cb
  },
}))

const pressAlertButton = (text: string) => {
  const buttons: AlertButton[] = jest.mocked(Alert.alert).mock.calls[0][2] ?? []
  buttons.find((button) => button.text === text)?.onPress?.()
}

describe('usePreventLeaveScreen', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    mockPreventArg = undefined
    mockPreventCb = undefined
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('blocks leaving the screen only while there are unsaved changes', () => {
    const { rerender } = renderHook(({ dirty }) => usePreventLeaveScreen(dirty), { initialProps: { dirty: true } })
    expect(mockPreventArg).toBe(true)

    rerender({ dirty: false })
    expect(mockPreventArg).toBe(false)
  })

  it('leaves the screen when the user discards the changes', () => {
    renderHook(() => usePreventLeaveScreen(true))
    const repeat = jest.fn()

    mockPreventCb?.({ repeat })
    pressAlertButton('Discard')

    expect(repeat).toHaveBeenCalledTimes(1)
  })

  it('stays on the screen when the user does not leave', () => {
    renderHook(() => usePreventLeaveScreen(true))
    const repeat = jest.fn()

    mockPreventCb?.({ repeat })
    pressAlertButton("Don't leave")

    expect(repeat).not.toHaveBeenCalled()
  })
})
