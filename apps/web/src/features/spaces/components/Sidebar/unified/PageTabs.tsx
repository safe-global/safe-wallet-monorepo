import type { ReactElement, ReactNode } from 'react'
import { cn } from '@safe-global/views/utils/cn'
import { isSafeInPage } from './scenario'
import type { Shell } from './useShell'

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

/**
 * The page's title, then its tabs or one line of secondary text, at the tabs' height so every page's card starts in the
 * same place. Under the Safe header, which already names the Safe, only the tabs stay.
 */
export const MoneyPageHeader = ({
  shell,
  title,
  subtitle,
  tabs,
}: {
  shell: Shell
  title: string
  subtitle?: string
  tabs?: ReactNode
}) => {
  if (shell.safe && isSafeInPage(shell.scenario)) return tabs ? <>{tabs}</> : null
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold">{title}</h1>
      {tabs ?? (subtitle && <p className="flex h-7 items-center text-sm text-muted-foreground">{subtitle}</p>)}
    </header>
  )
}
