import type { ReactElement } from 'react'

import { CopyValueButton } from './CopyValueButton'

/**
 * A right-aligned amount whose copy button sits just outside it, so amounts stay aligned with their
 * column. The button shows on row hover (`group/row`), on focus, and always on touch screens.
 */
export const CopyableValue = ({
  value,
  copyValue,
  label,
  onCopy,
}: {
  value: string
  copyValue: string
  label: string
  onCopy: (value: string) => void
}): ReactElement => (
  <span className="relative inline-block whitespace-nowrap tabular-nums">
    <span className="cursor-text select-all" onClick={(event) => event.stopPropagation()}>
      {value}
    </span>
    <span className="absolute top-1/2 -right-9 -translate-y-1/2 opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
      <CopyValueButton value={copyValue} label={label} onCopy={onCopy} />
    </span>
  </span>
)
