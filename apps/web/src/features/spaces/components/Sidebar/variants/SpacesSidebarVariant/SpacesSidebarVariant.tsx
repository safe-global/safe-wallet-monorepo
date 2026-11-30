import type { ReactElement, ReactNode } from 'react'
import { motion } from 'motion/react'
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarSeparator,
} from '@safe-global/views/components/ui/sidebar'
import css from '../../styles.module.css'
import type {
  SpaceSelectorProps,
  ResolvedSidebarNavItem,
  ResolvedSidebarGroup,
} from '@safe-global/views/features/spaces/components/Sidebar/types'
import { NavItem } from '../NavItem/NavItem'
import { SidebarDeveloperGroup } from '../SidebarDeveloperGroup/SidebarDeveloperGroup'
import { SpaceSelectorDropdown } from '../SpaceSelectorDropdown/SpaceSelectorDropdown'
import { containerVariants, itemVariants } from '@safe-global/views/features/spaces/components/Sidebar/constants'

interface SpacesSidebarVariantProps extends SpaceSelectorProps {
  mainNavItems: ResolvedSidebarNavItem[] | null
  setupGroup: ResolvedSidebarGroup | null
  isLoading?: boolean
  /** Replaces the space selector. */
  header?: ReactNode
}

const SPACES_MAIN_NAV_SKELETON_COUNT = 3
const SPACES_SETUP_GROUP_SKELETON_COUNT = 2

export const SpacesSidebarVariant = ({
  selectedSpace,
  spaces,
  mainNavItems,
  setupGroup,
  isLoading = false,
  header,
}: SpacesSidebarVariantProps): ReactElement => {
  const displayMainNavItems = mainNavItems || Array(SPACES_MAIN_NAV_SKELETON_COUNT).fill(null)
  const displaySetupItems = setupGroup?.items || Array(SPACES_SETUP_GROUP_SKELETON_COUNT).fill(null)

  return (
    <SidebarContent>
      <motion.div variants={containerVariants} initial="hidden" animate="visible">
        {header ?? (
          <motion.div variants={itemVariants} className="mb-6 group-data-[collapsible=icon]:mb-4">
            <SidebarGroup className={css.sidebarGroup}>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SpaceSelectorDropdown selectedSpace={selectedSpace} spaces={spaces} />
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </motion.div>
        )}

        {/* Main Navigation */}
        <motion.div variants={itemVariants}>
          <SidebarGroup className={css.sidebarGroup}>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {displayMainNavItems.map((item, index) => (
                  <NavItem
                    key={item?.href ?? `skeleton-main-${index}`}
                    item={item}
                    isSpacesVariant
                    isLoading={isLoading}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </motion.div>

        {/* Setup Group */}
        <motion.div variants={itemVariants}>
          <SidebarGroup className={css.sidebarGroup}>
            <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
              {setupGroup?.label ?? ''}
            </SidebarGroupLabel>
            <SidebarSeparator className={css.collapsedSeparator} />
            <SidebarGroupContent>
              <SidebarMenu className="gap-0">
                {displaySetupItems.map((item, index) => (
                  <NavItem
                    key={item?.href ?? `skeleton-setup-${index}`}
                    item={item}
                    isSpacesVariant
                    isLoading={isLoading}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </motion.div>

        <SidebarDeveloperGroup isLoading={isLoading} />
      </motion.div>
    </SidebarContent>
  )
}
