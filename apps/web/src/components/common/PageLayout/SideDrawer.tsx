import { SpacesEnhancedSidebar } from '@/features/spaces/public/components/SpacesEnhancedSidebar'
import { useRouter } from 'next/router'
import { useEffect, type ReactElement } from 'react'
import { ChevronsLeft, ChevronsRight } from 'lucide-react'

import classnames from 'classnames'
import css from './styles.module.css'
import useDebounce from '@safe-global/utils/hooks/useDebounce'
import { useIsSidebarRoute } from '@/hooks/useIsSidebarRoute'
import { ShadcnProvider } from '@safe-global/views/components/ui/ShadcnProvider'
import { useDarkMode } from '@/hooks/useDarkMode'
import { Button } from '@safe-global/views/components/ui/button'
import { Sheet, SheetContent } from '@safe-global/views/components/ui/sheet'
import { useIsBelowMd, useMediaQuery } from '@/hooks/useMediaQuery'

type SideDrawerProps = {
  isOpen: boolean
  onToggle: (isOpen: boolean) => void
  onSidebarOpenChange?: (open: boolean) => void
  isSidebarExpanded?: boolean
  /** The parent owns the expanded state, so its own toggle can fold the sidebar to the icon rail. */
  isExpandedControlled?: boolean
}

const SideDrawer = ({
  isOpen,
  onToggle,
  onSidebarOpenChange,
  isSidebarExpanded = true,
  isExpandedControlled = false,
}: SideDrawerProps): ReactElement => {
  const isSmallScreen = useIsBelowMd()
  const isTabletDrawer = useMediaQuery('(min-width:768px) and (max-width:899.95px)')
  const [, isSafeAppRoute] = useIsSidebarRoute()
  const isDarkMode = useDarkMode()

  const showSidebarToggle = isSafeAppRoute && !isSmallScreen
  // Keep the sidebar hidden on small screens via CSS until we collapse it via JS.
  // With a small delay to avoid flickering.
  const smDrawerHidden = useDebounce(!isSmallScreen, 300)
  const router = useRouter()

  useEffect(() => {
    const closeSidebar = isSmallScreen || isSafeAppRoute
    onToggle(!closeSidebar)
  }, [isSmallScreen, isSafeAppRoute, onToggle])

  // Close the drawer whenever the route changes
  useEffect(() => {
    const onRouteChange = () => isSmallScreen && onToggle(false)
    router.events.on('routeChangeStart', onRouteChange)

    return () => {
      router.events.off('routeChangeStart', onRouteChange)
    }
  }, [onToggle, router, isSmallScreen])

  const sidebar = isTabletDrawer ? (
    <ShadcnProvider dark={isDarkMode} className="h-full">
      <SpacesEnhancedSidebar
        isDrawerOpen={isOpen}
        onDrawerClose={() => onToggle(false)}
        onOpenChange={onSidebarOpenChange}
        isContainedInDrawer
      />
    </ShadcnProvider>
  ) : (
    <SpacesEnhancedSidebar
      isDrawerOpen={isOpen}
      onDrawerClose={() => onToggle(false)}
      onOpenChange={onSidebarOpenChange}
      isExpanded={isExpandedControlled ? isSidebarExpanded : undefined}
    />
  )

  return (
    <>
      {isSmallScreen ? (
        // Below `md` the drawer is a temporary overlay with a backdrop / focus trap.
        // `smDrawerHidden` is still true for the ~300ms after the viewport crosses below `md`, before
        // the effect above has collapsed the drawer. The Sheet's backdrop is a portal sibling of its
        // content, so it cannot be hidden with CSS the way the shared MUI Drawer was — keep the Sheet
        // closed for that window instead.
        <Sheet open={isOpen && !smDrawerHidden} onOpenChange={onToggle}>
          <SheetContent
            side="left"
            showCloseButton={false}
            size="auto"
            padding="none"
            className={classnames(
              // eslint-disable-next-line no-restricted-syntax -- border-0 removes base data-[side]:border-r; no borderless-sheet token
              'border-0',
              isTabletDrawer &&
                // eslint-disable-next-line no-restricted-syntax -- tablet drawer is a bespoke transparent full-height overlay
                'flex h-dvh max-h-dvh overflow-visible bg-transparent bg-none shadow-none [&]:bg-transparent',
            )}
          >
            <aside className={isTabletDrawer ? 'flex h-dvh' : undefined}>{sidebar}</aside>
          </SheetContent>
        </Sheet>
      ) : (
        // From `md` up the drawer is persistent: no backdrop, main content stays interactive.
        <aside
          className={classnames(
            'fixed inset-y-0 left-0 z-[1150]',
            !isOpen && 'hidden',
            smDrawerHidden ? css.smDrawerHidden : undefined,
          )}
        >
          {sidebar}
        </aside>
      )}

      {showSidebarToggle && (
        <div
          className={classnames(
            css.sidebarTogglePosition,
            isOpen && (isSidebarExpanded ? css.sidebarOpen : css.sidebarCollapsed),
          )}
        >
          <div className={css.sidebarToggle} role="button" onClick={() => onToggle(!isOpen)}>
            <Button variant="ghost" size="icon-sm" aria-label="collapse sidebar">
              {isOpen ? <ChevronsLeft className="size-5" /> : <ChevronsRight className="size-5" />}
            </Button>
          </div>
        </div>
      )}
    </>
  )
}

export default SideDrawer
