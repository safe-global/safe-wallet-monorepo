import type { ReactElement } from 'react'
import { cn } from '@safe-global/views/utils/cn'

/** A page's own views under its title, as a small segmented control. Transactions and Assets share it. */
export const PageTabs = <T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string
  tabs: { value: T; label: string; count?: number }[]
  value: T
  onChange: (value: T) => void
}): ReactElement => (
  <div role="tablist" aria-label={label} className="flex h-7 w-fit gap-0.5 rounded-[7px] bg-muted p-0.5">
    {tabs.map((tab) => {
      const isSelected = tab.value === value
      return (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={isSelected}
          onClick={() => onChange(tab.value)}
          className={cn(
            'flex h-6 cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 text-xs whitespace-nowrap transition-colors',
            isSelected
              ? 'bg-background font-medium text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {tab.label}
          {tab.count !== undefined && <span className="text-muted-foreground tabular-nums">{tab.count}</span>}
        </button>
      )
    })}
  </div>
)
