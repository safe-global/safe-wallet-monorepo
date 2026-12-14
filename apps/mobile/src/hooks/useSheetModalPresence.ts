import { useCallback, useEffect, useRef, type RefObject } from 'react'
import type { BottomSheetModal } from '@gorhom/bottom-sheet'

/**
 * Presents the sheet while `presentFor` is truthy, and again when it changes to another truthy value.
 * Pass the returned handler as the sheet's `onDismiss`. Since gorhom 5.2.10, `dismiss()` on a closed
 * sheet blocks every later `present()` (gorhom#2669), so this dismisses only an open sheet.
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
