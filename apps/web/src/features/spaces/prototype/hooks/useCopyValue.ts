import { useState } from 'react'

import type { ReportsPageProps } from '@safe-global/views/features/spaces/components/Reports/ReportsPage'
import useCopyToClipboard from '@/hooks/useCopyToClipboard'

export const useCopyValue = (): Pick<ReportsPageProps, 'copiedValue' | 'onCopy'> => {
  const { copied, copy } = useCopyToClipboard()
  const [value, setValue] = useState<string>()

  return {
    copiedValue: copied ? value : undefined,
    onCopy: (next) => {
      setValue(next)
      void copy(next)
    },
  }
}
