import { useEffect, useState, type ReactElement } from 'react'
import { Check, Copy } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'

const COPIED_MS = 1500

/** The address book's copy control, for a value: a tick and "Copied" for a moment after a click. */
export const CopyValueButton = ({
  value,
  label,
  onCopy,
}: {
  value: string
  label: string
  onCopy: (value: string) => void
}): ReactElement => {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost-muted"
              size="icon-xs"
              aria-label={label}
              onClick={(event) => {
                event.stopPropagation()
                onCopy(value)
                setCopied(true)
              }}
            />
          }
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        </TooltipTrigger>
        <TooltipContent>{copied ? 'Copied' : 'Copy'}</TooltipContent>
      </Tooltip>
      {copied && (
        <span role="status" className="sr-only">
          Copied
        </span>
      )}
    </>
  )
}
