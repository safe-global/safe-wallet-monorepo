import { useState, type ReactElement } from 'react'
import { ChevronsUpDown } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { SidebarMenuAction, SidebarMenuButton, useSidebar } from '@safe-global/views/components/ui/sidebar'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { getSafeAddress } from './fixtures'
import { SafeList } from './SafeList'
import type { Shell } from './useShell'

/** The open Safe as a sidebar row that is also its Overview. The chevron inside the row switches Safe. */
export const SafeItem = ({ shell }: { shell: Shell }): ReactElement | null => {
  const { pickedSafe, workspace, hasAllSafes } = shell
  const { isMobile, setOpenMobile } = useSidebar()
  const [isOpen, setIsOpen] = useState(false)

  if (!pickedSafe) return null

  const open = (safe: string | null, page?: 'overview') => {
    setIsOpen(false)
    if (isMobile) setOpenMobile(false)
    void shell.pickSafe(workspace.id, safe, page)
  }

  return (
    <>
      <SidebarMenuButton
        size="lg"
        isActive={shell.pageKey === 'overview'}
        className={cn('h-9 gap-3', css.sidebarInteractive, css.sidebarNavItem)}
        aria-label={`${pickedSafe.name}, Overview`}
        onClick={() => open(pickedSafe.safe, 'overview')}
        data-testid="unified-safe-overview-item"
      >
        <span className="shrink-0">
          <Identicon address={getSafeAddress(pickedSafe.safe)} size={16} />
        </span>
        <span className="truncate group-data-[collapsible=icon]:hidden">{pickedSafe.name}</span>
      </SidebarMenuButton>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          render={
            <SidebarMenuAction
              className="text-muted-foreground"
              aria-label="Switch Safe"
              data-testid="unified-safe-switch"
            />
          }
        >
          <ChevronsUpDown aria-hidden />
        </PopoverTrigger>
        <PopoverContent side={isMobile ? 'bottom' : 'right'} align="start" className="w-80 p-2">
          <SafeList
            workspace={workspace}
            selected={pickedSafe.safe}
            hasAllSafes={hasAllSafes}
            onPick={(safe) => open(safe)}
            autoFocus={!isMobile}
          />
        </PopoverContent>
      </Popover>
    </>
  )
}
