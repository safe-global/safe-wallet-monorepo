import { useCallback, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Sheet, SheetContent } from '@safe-global/views/components/ui/sheet'
import { useIsMobile } from '@safe-global/views/hooks/use-mobile'
import { cn } from '@safe-global/views/utils/cn'
import { DrawerContext } from '@safe-global/views/components/common/Drawer/components/DrawerContext'
import { DrawerResizeHandle } from '@safe-global/views/components/common/Drawer/components/DrawerResizeHandle'

const WIDTHS = { md: 440, lg: 700 } as const
const MIN_WIDTH = 360
// Matches the floating panel's 12px inset on each side
const VIEWPORT_GUTTER = 24

export type DrawerProps = {
  open: boolean
  onClose: () => void
  size?: 'md' | 'lg'
  /** Adds an expand button to the header that fills the screen. Phones are always full screen. */
  expandable?: boolean
  /** Adds a drag handle on the left edge. The width resets when the drawer closes. */
  resizable?: boolean
  ariaLabel?: string
  children?: ReactNode
}

const SAFE_AREA_PADDING =
  'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]'

/** Calls `reset` on the next open rather than on close, so the layout holds while the drawer slides out. */
const useResetOnOpen = (open: boolean, reset: () => void): void => {
  const [wasOpen, setWasOpen] = useState(open)
  if (open === wasOpen) return
  setWasOpen(open)
  if (open) reset()
}

const panelLayout = (fullScreen: boolean, size: 'md' | 'lg') =>
  fullScreen
    ? { size: 'full' as const, variant: 'default' as const, dataFullScreen: true }
    : { size, variant: 'floating' as const, dataFullScreen: undefined }

const maxDrawerWidth = (viewportWidth: number | null): number =>
  viewportWidth === null ? WIDTHS.lg : Math.max(MIN_WIDTH, viewportWidth - VIEWPORT_GUTTER)

const useDrawerWidth = (size: 'md' | 'lg', open: boolean, showResizeHandle: boolean) => {
  const [width, setWidth] = useState<number | null>(null)
  const [viewportWidth, setViewportWidth] = useState<number | null>(null)

  useEffect(() => {
    if (!open || !showResizeHandle) return
    const update = () => setViewportWidth(window.innerWidth)
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [open, showResizeHandle])

  const maxWidth = maxDrawerWidth(viewportWidth)
  const currentWidth = Math.min(width ?? WIDTHS[size], maxWidth)
  return { width, setWidth, maxWidth, currentWidth }
}

const panelStyle = (showResizeHandle: boolean, width: number | null, currentWidth: number) =>
  showResizeHandle && width !== null ? { width: currentWidth } : undefined

const DrawerFrame = ({ fullScreen, children }: { fullScreen: boolean; children?: ReactNode }): ReactElement => (
  <div className={cn('flex min-h-0 flex-1 flex-col gap-3 overflow-hidden', fullScreen && SAFE_AREA_PADDING)}>
    {children}
  </div>
)

type FallbackCloseProps = { open: boolean; headerCount: number; onClose: () => void }

const FallbackClose = ({ open, headerCount, onClose }: FallbackCloseProps): ReactElement | null =>
  open && headerCount === 0 ? (
    <Button variant="surface" size="icon" onClick={onClose} aria-label="Close" className="absolute top-6 right-6">
      <X />
    </Button>
  ) : null

export const Drawer = ({
  open,
  onClose,
  size = 'md',
  expandable = false,
  resizable = false,
  ariaLabel,
  children,
}: DrawerProps): ReactElement => {
  const isMobile = useIsMobile()
  const [headerCount, setHeaderCount] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const fullScreen = isMobile || expanded
  const showResizeHandle = resizable && !fullScreen
  const { width, setWidth, maxWidth, currentWidth } = useDrawerWidth(size, open, showResizeHandle)

  useResetOnOpen(open, () => {
    setExpanded(false)
    setWidth(null)
  })
  const canExpand = expandable && !isMobile
  const layout = panelLayout(fullScreen, size)

  const registerHeader = useCallback(() => {
    setHeaderCount((count) => count + 1)
    return () => setHeaderCount((count) => count - 1)
  }, [])

  const toggleFullScreen = useCallback(() => setExpanded((value) => !value), [])

  const context = useMemo(
    () => ({
      onClose,
      registerHeader,
      fullScreen,
      toggleFullScreen: canExpand ? toggleFullScreen : undefined,
      titleNamesDialog: !ariaLabel,
    }),
    [onClose, registerHeader, fullScreen, canExpand, toggleFullScreen, ariaLabel],
  )

  return (
    <Sheet
      open={open}
      onOpenChange={(isOpen, details) => {
        if (isOpen) return
        // Escape steps back out of full screen first, then closes
        if (expanded && details.reason === 'escape-key') {
          setExpanded(false)
          return
        }
        onClose()
      }}
    >
      <SheetContent
        side="right"
        size={layout.size}
        variant={layout.variant}
        surface="raised"
        padding="none"
        showCloseButton={false}
        aria-label={ariaLabel}
        data-full-screen={layout.dataFullScreen}
        style={panelStyle(showResizeHandle, width, currentWidth)}
      >
        {showResizeHandle && (
          <DrawerResizeHandle width={currentWidth} min={MIN_WIDTH} max={maxWidth} onResize={setWidth} />
        )}

        <DrawerContext.Provider value={context}>
          <DrawerFrame fullScreen={fullScreen}>{children}</DrawerFrame>
        </DrawerContext.Provider>

        <FallbackClose open={open} headerCount={headerCount} onClose={onClose} />
      </SheetContent>
    </Sheet>
  )
}
