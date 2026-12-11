import { renderHook, act } from '@testing-library/react-native'
import type { BottomSheetModal } from '@gorhom/bottom-sheet'
import { useSheetModalPresence } from '../useSheetModalPresence'

const makeRef = () => {
  const sheet = { present: jest.fn(), dismiss: jest.fn() }
  return { sheet, ref: { current: sheet as unknown as BottomSheetModal } }
}

describe('useSheetModalPresence', () => {
  it('does not dismiss a sheet that was never presented', () => {
    const { sheet, ref } = makeRef()

    renderHook(() => useSheetModalPresence(ref, false))

    expect(sheet.present).not.toHaveBeenCalled()
    expect(sheet.dismiss).not.toHaveBeenCalled()
  })

  it('presents when the value becomes truthy and dismisses when it becomes falsy', () => {
    const { sheet, ref } = makeRef()
    const { rerender } = renderHook(({ value }) => useSheetModalPresence(ref, value), {
      initialProps: { value: null as object | null },
    })

    rerender({ value: { id: 1 } })
    expect(sheet.present).toHaveBeenCalledTimes(1)

    rerender({ value: null })
    expect(sheet.dismiss).toHaveBeenCalledTimes(1)
  })

  it('does not dismiss again after the sheet closed by itself', () => {
    const { sheet, ref } = makeRef()
    const onDismiss = jest.fn()
    const { result, rerender } = renderHook(({ value }) => useSheetModalPresence(ref, value, onDismiss), {
      initialProps: { value: true },
    })

    act(() => result.current())
    rerender({ value: false })

    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(sheet.dismiss).not.toHaveBeenCalled()
  })

  it('presents again when the value changes to another truthy value', () => {
    const { sheet, ref } = makeRef()
    const first = { id: 'a' }
    const { result, rerender } = renderHook(({ value }) => useSheetModalPresence(ref, value), {
      initialProps: { value: first },
    })

    act(() => result.current())
    rerender({ value: { id: 'b' } })

    expect(sheet.present).toHaveBeenCalledTimes(2)
    expect(sheet.dismiss).not.toHaveBeenCalled()
  })
})
