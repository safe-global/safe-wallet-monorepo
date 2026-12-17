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
  /** Opens at this width in px instead of the size's, for content with a known minimum */
  defaultWidth?: number
  ariaLabel?: string
  children?: ReactNode
}

type WidthOptions = Pick<DrawerProps, 'size' | 'defaultWidth'> & {
  width: number | null
  viewportWidth: number | null
}

const resolveWidths = ({ size = 'md', defaultWidth, width, viewportWidth }: WidthOptions) => {
  const maxWidth = viewportWidth === null ? WIDTHS.lg : Math.max(MIN_WIDTH, viewportWidth - VIEWPORT_GUTTER)
  const currentWidth = Math.min(width ?? defaultWidth ?? WIDTHS[size], maxWidth)
  const hasCustomWidth = width !== null || Boolean(defaultWidth)
  return { maxWidth, currentWidth, hasCustomWidth }
}

type ModeOptions = Pick<DrawerProps, 'expandable' | 'resizable'> & { isMobile: boolean; expanded: boolean }

const resolveMode = ({ isMobile, expanded, expandable = false, resizable = false }: ModeOptions) => {
  const fullScreen = isMobile || expanded
  return { fullScreen, showResizeHandle: resizable && !fullScreen, canExpand: expandable && !isMobile }
}

const sheetLayout = (fullScreen: boolean, size: 'md' | 'lg', width: number | undefined) => ({
  size: fullScreen ? ('full' as const) : size,
  variant: fullScreen ? ('default' as const) : ('floating' as const),
  dataFullScreen: fullScreen || undefined,
  style: !fullScreen && width !== undefined ? { width } : undefined,
})

// Reset on the next open, so the layout holds while the drawer slides out
const useResetOnOpen = (open: boolean) => {
  const [expanded, setExpanded] = useState(false)
  const [width, setWidth] = useState<number | null>(null)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setExpanded(false)
      setWidth(null)
    }
  }
  return { expanded, setExpanded, width, setWidth }
}

const useViewportWidth = (active: boolean): number | null => {
  const [viewportWidth, setViewportWidth] = useState<number | null>(null)

  useEffect(() => {
    if (!active) {
      return
    }
    const update = () => setViewportWidth(window.innerWidth)
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [active])

  return viewportWidth
}

const useHeaderCount = () => {
  const [headerCount, setHeaderCount] = useState(0)

  const registerHeader = useCallback(() => {
    setHeaderCount((count) => count + 1)
    return () => setHeaderCount((count) => count - 1)
  }, [])

  return { headerCount, registerHeader }
}

const DrawerFrame = ({ fullScreen, children }: { fullScreen: boolean; children?: ReactNode }): ReactElement => (
  <div
    className={cn(
      'flex min-h-0 flex-1 flex-col gap-3 overflow-hidden',
      fullScreen &&
        'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]',
    )}
  >
    {children}
  </div>
)

const FallbackClose = ({ onClose }: { onClose: () => void }): ReactElement => (
  <Button variant="surface" size="icon" onClick={onClose} aria-label="Close" className="absolute top-6 right-6">
    <X />
  </Button>
)

export const Drawer = ({
  open,
  onClose,
  size = 'md',
  expandable,
  resizable,
  defaultWidth,
  ariaLabel,
  children,
}: DrawerProps): ReactElement => {
  const isMobile = useIsMobile()
  const { headerCount, registerHeader } = useHeaderCount()
  const { expanded, setExpanded, width, setWidth } = useResetOnOpen(open)
  const { fullScreen, showResizeHandle, canExpand } = resolveMode({ isMobile, expanded, expandable, resizable })
  const viewportWidth = useViewportWidth(open && showResizeHandle)
  const { maxWidth, currentWidth, hasCustomWidth } = resolveWidths({ size, defaultWidth, width, viewportWidth })
  const layout = sheetLayout(fullScreen, size, hasCustomWidth ? currentWidth : undefined)

  const toggleFullScreen = useCallback(() => setExpanded((value) => !value), [setExpanded])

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

  const handleOpenChange = (isOpen: boolean, details: { reason: string }) => {
    if (isOpen) {
      return
    }
    // Escape steps back out of full screen first, then closes
    if (expanded && details.reason === 'escape-key') {
      setExpanded(false)
      return
    }
    onClose()
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        size={layout.size}
        variant={layout.variant}
        surface="raised"
        padding="none"
        showCloseButton={false}
        aria-label={ariaLabel}
        data-full-screen={layout.dataFullScreen}
        style={layout.style}
      >
        {showResizeHandle && (
          <DrawerResizeHandle width={currentWidth} min={MIN_WIDTH} max={maxWidth} onResize={setWidth} />
        )}

        <DrawerContext.Provider value={context}>
          <DrawerFrame fullScreen={fullScreen}>{children}</DrawerFrame>
        </DrawerContext.Provider>

        {open && headerCount === 0 && <FallbackClose onClose={onClose} />}
      </SheetContent>
    </Sheet>
  )
}
