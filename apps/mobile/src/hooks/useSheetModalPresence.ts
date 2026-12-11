import { useCallback, useEffect, useRef, type RefObject } from 'react'
import type { BottomSheetModal } from '@gorhom/bottom-sheet'

/**
 * Presents and dismisses a `BottomSheetModal` from a value.
 *
 * Since @gorhom/bottom-sheet 5.2.10, `dismiss()` on a sheet that is not open (never presented, or
 * already closed by a swipe) leaves the modal in a dismissing state, and every later `present()`
 * renders nothing (gorhom/react-native-bottom-sheet#2669). This hook calls `dismiss()` only while
 * the sheet is open.
 *
 * @param ref - The sheet's ref.
 * @param presentFor - The sheet is open while this value is truthy. A change to another truthy
 *   value presents the sheet again, for example when a queue moves to its next item.
 * @param onDismiss - Called when the sheet closes, after the hook records that it is closed.
 * @returns The handler to pass as the sheet's `onDismiss` prop.
 */
export function useSheetModalPresence(
  ref: RefObject<BottomSheetModal | null>,
  presentFor: unknown,
  onDismiss?: () => void,
): () => void {
  const isOpen = useRef(false)

  useEffect(() => {
    if (presentFor) {
      isOpen.current = true
      ref.current?.present()
      return
    }
    if (isOpen.current) {
      isOpen.current = false
      ref.current?.dismiss()
    }
  }, [ref, presentFor])

  return useCallback(() => {
    isOpen.current = false
    onDismiss?.()
  }, [onDismiss])
}
