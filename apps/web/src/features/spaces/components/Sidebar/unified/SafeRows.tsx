import { useState, type ReactElement } from 'react'
import { Layers2, Pin } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@safe-global/views/components/ui/sidebar'
import css from '../styles.module.css'
import { getSafeAddress, getSafeSwitcherDetails, orderByPins, shortAddress, type MockSafe } from './fixtures'
import { useScenario } from './scenario'
import { SafeList } from './SafeList'
import type { Shell } from './useShell'

/** Three Safes in the sidebar, or more when more are pinned from the full list. */
const VISIBLE_SAFES = 3
const ROW_CLASS = `h-9 gap-3 ${css.sidebarInteractive} ${css.sidebarNavItem}`
const LABEL_CLASS = 'truncate group-data-[collapsible=icon]:hidden'

/** "Core funds" over "0xBd69…6415 · 2 networks · 2 to sign", for the rail's tooltip. */
const getRailTip = (safe: MockSafe, isPersonal: boolean): string => {
  const { chainIds, pending } = getSafeSwitcherDetails(safe, isPersonal)
  const networks = chainIds.length === 1 ? '1 network' : `${chainIds.length} networks`
  const toSign = pending ? ` · ${pending} to sign` : ''
  return `${safe.name}\n${shortAddress(safe.safe)} · ${networks}${toSign}`
}

/** The workspace's Safes as sidebar rows. Opening one swaps the sidebar for that Safe's own list. */
export const SafeRows = ({ shell }: { shell: Shell }): ReactElement => {
  const { workspace } = shell
  const { isMobile, setOpenMobile } = useSidebar()
  const [isListOpen, setIsListOpen] = useState(false)
  const [{ pinnedSafes }, update] = useScenario()
  const safes = orderByPins(workspace.safes, pinnedSafes)

  const togglePin = (safe: string) =>
    update({
      pinnedSafes: pinnedSafes.includes(safe) ? pinnedSafes.filter((p) => p !== safe) : [...pinnedSafes, safe],
    })

  const open = (safe: string | null) => {
    setIsListOpen(false)
    if (!safe) return
    if (isMobile) setOpenMobile(false)
    void shell.pickSafe(workspace.id, safe)
  }

  const visibleCount = Math.max(VISIBLE_SAFES, safes.filter((s) => pinnedSafes.includes(s.safe)).length)
  const visible = safes.slice(0, visibleCount)
  // The open Safe always has a row, so the "In page" layout can mark where you are.
  const openSafe = safes.find((s) => s.safe === shell.safe)
  if (openSafe && !visible.includes(openSafe)) visible.push(openSafe)

  return (
    <>
      {visible.map((s) => {
        const isPinned = pinnedSafes.includes(s.safe)
        return (
          <SidebarMenuItem key={s.safe}>
            <SidebarMenuButton
              size="lg"
              className={ROW_CLASS}
              isActive={s.safe === shell.safe}
              data-rail-tip={getRailTip(s, workspace.context === 'accounts')}
              onClick={() => open(s.safe)}
              data-testid="unified-safe-nav-row"
            >
              <span className="shrink-0">
                <Identicon address={getSafeAddress(s.safe)} size={16} />
              </span>
              <span className={LABEL_CLASS}>{s.name}</span>
            </SidebarMenuButton>
            <SidebarMenuAction
              showOnHover={!isPinned}
              className={css.pinAction}
              aria-label={isPinned ? `Unpin ${s.name}` : `Pin ${s.name} to the top`}
              aria-pressed={isPinned}
              onClick={() => togglePin(s.safe)}
              data-testid="unified-safe-pin"
            >
              <Pin aria-hidden />
            </SidebarMenuAction>
          </SidebarMenuItem>
        )
      })}
      {workspace.safes.length > visibleCount && (
        <SidebarMenuItem>
          <Popover open={isListOpen} onOpenChange={setIsListOpen}>
            {/* Opens on hover too, so the rail can show every Safe without a click. */}
            <PopoverTrigger
              openOnHover
              delay={80}
              render={
                <SidebarMenuButton
                  size="lg"
                  className={ROW_CLASS}
                  aria-label={`Show all ${workspace.safes.length} Safes`}
                  data-testid="unified-safe-nav-all"
                />
              }
            >
              <Layers2 aria-hidden />
              <span className={LABEL_CLASS}>Show all {workspace.safes.length}</span>
            </PopoverTrigger>
            <PopoverContent side={isMobile ? 'bottom' : 'right'} align="start" sideOffset={8} className="w-80 p-2">
              <SafeList workspace={workspace} hasAllSafes={false} onPick={open} autoFocus={!isMobile} />
            </PopoverContent>
          </Popover>
        </SidebarMenuItem>
      )}
    </>
  )
}
