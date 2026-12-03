import { toast } from 'sonner'

import useCopyToClipboard from '@/hooks/useCopyToClipboard'

/** Copies a plain number such as 18558546.50 and confirms it in a toast. */
export const useCopyValue = (): { onCopy: (value: string) => void } => {
  const { copy } = useCopyToClipboard()

  return {
    onCopy: (value) => {
      void copy(value)
      toast(`Copied ${value}`)
    },
  }
}
