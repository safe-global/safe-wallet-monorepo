import type { ReactElement } from 'react'

import { cn } from '@safe-global/views/utils/cn'

import { CopyValueButton } from '@safe-global/views/features/spaces/components/Reports/CopyValueButton/CopyValueButton'

/** The room a copy button takes after a value. A header or badge over the values takes it too, to line up with them. */
export const COPY_GUTTER = 'mr-7'

const COPY_BUTTON = cn(
  'absolute top-1/2 -right-7 -translate-y-1/2 opacity-0',
  'group-hover/row:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100',
)

/** An amount with its copy button in the margin after it, shown on row hover, on focus and on touch screens. */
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
  <span className={cn(COPY_GUTTER, 'relative inline-block whitespace-nowrap tabular-nums')}>
    <span className="cursor-text select-all" onClick={(event) => event.stopPropagation()}>
      {value}
    </span>
    <span className={COPY_BUTTON}>
      <CopyValueButton value={copyValue} label={label} onCopy={onCopy} />
    </span>
  </span>
)
