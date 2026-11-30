import { useState, type ReactElement } from 'react'
import { Layers2 } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from '@safe-global/views/components/ui/sidebar'
import css from '../styles.module.css'
import { getSafeAddress } from './fixtures'
import { SafeList } from './SafeList'
import type { Shell } from './useShell'

const VISIBLE_SAFES = 5
const ROW_CLASS = `h-9 gap-3 ${css.sidebarInteractive} ${css.sidebarNavItem}`
const LABEL_CLASS = 'truncate group-data-[collapsible=icon]:hidden'

/** The workspace's Safes as sidebar rows. Opening one swaps the sidebar for that Safe's own list. */
export const SafeRows = ({ shell }: { shell: Shell }): ReactElement => {
  const { workspace } = shell
  const { isMobile, setOpenMobile } = useSidebar()
  const [isListOpen, setIsListOpen] = useState(false)

  const open = (safe: string | null) => {
    setIsListOpen(false)
    if (!safe) return
    if (isMobile) setOpenMobile(false)
    void shell.pickSafe(workspace.context, safe)
  }

  return (
    <>
      {workspace.safes.slice(0, VISIBLE_SAFES).map((s) => (
        <SidebarMenuItem key={s.safe}>
          <SidebarMenuButton
            size="lg"
            className={ROW_CLASS}
            title={s.name}
            onClick={() => open(s.safe)}
            data-testid="unified-safe-nav-row"
          >
            <span className="-mx-0.5 shrink-0">
              <Identicon address={getSafeAddress(s.safe)} size={20} />
            </span>
            <span className={LABEL_CLASS}>{s.name}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
      {workspace.safes.length > VISIBLE_SAFES && (
        <SidebarMenuItem>
          <Popover open={isListOpen} onOpenChange={setIsListOpen}>
            <PopoverTrigger
              render={<SidebarMenuButton size="lg" className={ROW_CLASS} data-testid="unified-safe-nav-all" />}
            >
              <Layers2 aria-hidden />
              <span className={LABEL_CLASS}>Show all {workspace.safes.length}</span>
            </PopoverTrigger>
            <PopoverContent side={isMobile ? 'bottom' : 'right'} align="start" className="w-64 p-2">
              <SafeList workspace={workspace} hasAllSafes={false} onPick={open} autoFocus={!isMobile} />
            </PopoverContent>
          </Popover>
        </SidebarMenuItem>
      )}
    </>
  )
}
