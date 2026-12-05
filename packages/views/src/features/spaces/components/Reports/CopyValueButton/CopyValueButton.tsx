import type { ReactElement } from 'react'
import { Copy } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'

export const CopyValueButton = ({
  value,
  label,
  onCopy,
}: {
  value: string
  label: string
  onCopy: (value: string) => void
}): ReactElement => (
  <Button
    variant="ghost-muted"
    size="icon-sm"
    aria-label={label}
    title="Copy"
    onClick={(event) => {
      event.stopPropagation()
      onCopy(value)
    }}
  >
    <Copy />
  </Button>
)
