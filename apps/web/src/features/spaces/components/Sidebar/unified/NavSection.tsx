import {
  useCallback,
  useEffect,
  useSyncExternalStore,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react'
import { Cable, ChevronDown, CircleDollarSign, Radar, Vault } from 'lucide-react'
import { motion } from 'motion/react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@safe-global/views/components/ui/collapsible'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarSeparator,
  useSidebar,
} from '@safe-global/views/components/ui/sidebar'
import { itemVariants } from '@safe-global/views/features/spaces/components/Sidebar/constants'
import { cn } from '@safe-global/views/utils/cn'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import css from '../styles.module.css'

export type SectionId = 'safes' | 'monitor' | 'defi' | 'connect'

const SECTIONS: Record<SectionId, { label: string; icon: ComponentType<{ className?: string }> }> = {
  safes: { label: 'Safes', icon: Vault },
  monitor: { label: 'Monitor', icon: Radar },
  defi: { label: 'Defi', icon: CircleDollarSign },
  connect: { label: 'Connect', icon: Cable },
}

// Kept outside React, so a section stays as the user left it when the sidebar swaps levels or the drawer closes.
// Until the user folds or opens one, each starts as its default: Connect and a locked section folded, the rest open.
const chosen = new Map<SectionId, boolean>()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Whether a sidebar section is open: as the user left it, else its default. */
export const useSectionOpen = (
  id: SectionId,
  isOpenByDefault = id !== 'connect',
): [boolean, (isOpen: boolean) => void] => {
  const isOpen = useSyncExternalStore(
    subscribe,
    () => chosen.get(id) ?? isOpenByDefault,
    () => isOpenByDefault,
  )
  const setIsOpen = useCallback(
    (next: boolean) => {
      if (next === (chosen.get(id) ?? isOpenByDefault)) return
      chosen.set(id, next)
      listeners.forEach((listener) => listener())
    },
    [id, isOpenByDefault],
  )
  return [isOpen, setIsOpen]
}

type NavSectionProps = {
  id: SectionId
  /** Shown beside the label, as the number of Safes is. */
  count?: number
  /** Every row is on a higher plan: the header carries one Pro chip for them all, and the section starts folded. */
  isLocked?: boolean
  /** The open page is one of this section's rows, so the section opens to show it. */
  hasActive?: boolean
  children: ReactNode
}

/** A group of sidebar rows under a header that folds it away. The icon rail has no headers, so it shows every row. */
export const NavSection = ({
  id,
  count,
  isLocked = false,
  hasActive = false,
  children,
}: NavSectionProps): ReactElement => {
  const { label, icon: Icon } = SECTIONS[id]
  const [isOpen, setIsOpen] = useSectionOpen(id, id !== 'connect' && !isLocked)
  const { state, isMobile } = useSidebar()
  const isRail = state === 'collapsed' && !isMobile

  useEffect(() => {
    if (hasActive) setIsOpen(true)
  }, [hasActive, setIsOpen])

  return (
    <motion.div variants={itemVariants}>
      <SidebarGroup className={cn(css.sidebarGroup, css.sectionGroup)}>
        <Collapsible
          open={isOpen || isRail}
          onOpenChange={(open) => setIsOpen(open)}
          className="flex w-full min-w-0 flex-col group-data-[collapsible=icon]:items-center"
        >
          <SidebarSeparator className={css.collapsedSeparator} />
          <CollapsibleTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className={`h-9 gap-3 group-data-[collapsible=icon]:hidden ${css.sidebarInteractive} ${css.sidebarNavItem} ${css.sectionHeader}`}
                data-testid={`unified-section-${id}`}
              />
            }
          >
            <Icon className={css.sectionIcon} />
            <span className="truncate">{label}</span>
            {count !== undefined && <span className="text-xs font-medium text-muted-foreground">{count}</span>}
            {isLocked && (
              <span className={cn('block h-4 w-6 shrink-0', css.sectionChip)} role="img" aria-label="Safe Pro">
                <ProChip className="size-full" />
              </span>
            )}
            <ChevronDown
              className={cn('ml-auto transition-transform', isOpen && 'rotate-180', css.sectionChevron)}
              data-open={isOpen || undefined}
              aria-hidden
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <SidebarGroupContent>
              <SidebarMenu
                className={cn(
                  css.sectionList,
                  isLocked && css.lockedSection,
                  'ml-4 w-auto gap-0 border-l border-sidebar-border pl-1 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:pl-0 [&_[data-sidebar=menu-button]]:font-medium',
                )}
              >
                {children}
              </SidebarMenu>
            </SidebarGroupContent>
          </CollapsibleContent>
        </Collapsible>
      </SidebarGroup>
    </motion.div>
  )
}
