import type { ReactElement } from 'react'
import { Check, Copy } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'

export const CopyValueButton = ({
  value,
  label,
  copiedValue,
  onCopy,
}: {
  value: string
  label: string
  copiedValue?: string
  onCopy: (value: string) => void
}): ReactElement => (
  <Button
    variant="ghost"
    size="icon-sm"
    aria-label={label}
    onClick={(event) => {
      event.stopPropagation()
      onCopy(value)
    }}
  >
    {copiedValue === value ? <Check /> : <Copy />}
  </Button>
)
