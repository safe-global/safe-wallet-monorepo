import { useCallback, useEffect, useRef, type RefObject } from 'react'
import type { BottomSheetModal } from '@gorhom/bottom-sheet'

// Since gorhom 5.2.10, dismiss() on a closed sheet blocks every later present()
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
