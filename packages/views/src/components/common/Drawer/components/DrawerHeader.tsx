import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { ArrowLeft, ChevronDown, ChevronUp, Maximize2, Minimize2, X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { ButtonGroup } from '@safe-global/views/components/ui/button-group'
import { Kbd } from '@safe-global/views/components/ui/kbd'
import { SheetTitle } from '@safe-global/views/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import {
  useDrawerContext,
  type DrawerContextValue,
} from '@safe-global/views/components/common/Drawer/components/DrawerContext'

export type DrawerHeaderAction = {
  label: string
  icon: ReactNode
  onClick?: () => void
  disabled?: boolean
  /** For a toggle such as "Expand all sections". */
  pressed?: boolean
  /** Shown in the tooltip. The page owns the key handling. */
  shortcut?: string
}

export type DrawerHeaderNavigation = {
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
  /** Where the open item sits in its list, such as "3 of 12". Announced when it changes. */
  position?: string
  /** Key hints for the tooltips, such as `{ previous: 'K', next: 'J' }`. Pass only when the page handles those keys. */
  shortcuts?: { previous: string; next: string }
}

export type DrawerHeaderProps = {
  title: ReactNode
  /** Leading visual: an icon tile, an identicon or a token mark. */
  media?: ReactNode
  subtitle?: ReactNode
  /** Takes the second line in place of the subtitle, so the drawer never says two things there. */
  status?: ReactNode
  onBack?: () => void
  navigation?: DrawerHeaderNavigation
  actions?: DrawerHeaderAction[]
}

const FADE = 'linear-gradient(to right, #000 calc(100% - 32px), transparent)'

/** One line that fades out at the end, only when it doesn't fit. */
const FittedTitle = ({ children }: { children: ReactNode }): ReactElement => {
  const ref = useRef<HTMLSpanElement>(null)
  const [overflowing, setOverflowing] = useState(false)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const measure = () => setOverflowing(element.scrollWidth > element.clientWidth + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [children])

  return (
    <span
      ref={ref}
      title={overflowing && typeof children === 'string' ? children : undefined}
      className="block min-w-0 overflow-hidden whitespace-nowrap"
      style={overflowing ? { maskImage: FADE, WebkitMaskImage: FADE } : undefined}
    >
      {children}
    </span>
  )
}

/** Names the dialog, so screen readers announce the title when the drawer opens. */
const DialogHeading = (props: ComponentProps<'h2'>): ReactElement => <SheetTitle render={<h2 />} {...props} />

const HeaderButton = ({ label, icon, onClick, disabled, pressed, shortcut }: DrawerHeaderAction): ReactElement => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={label}
          aria-pressed={pressed}
          disabled={disabled}
          onClick={onClick}
        />
      }
    >
      {icon}
    </TooltipTrigger>
    <TooltipContent>
      {label}
      {shortcut && <Kbd>{shortcut}</Kbd>}
    </TooltipContent>
  </Tooltip>
)

const backButton = (onBack?: () => void): DrawerHeaderAction[] =>
  onBack ? [{ label: 'Back', icon: <ArrowLeft />, onClick: onBack }] : []

const navigationButtons = (navigation?: DrawerHeaderNavigation): DrawerHeaderAction[] => {
  if (!navigation?.onPrevious && !navigation?.onNext) return []
  const { onPrevious, onNext, hasPrevious, hasNext, shortcuts } = navigation
  return [
    {
      label: 'Previous',
      icon: <ChevronUp />,
      onClick: onPrevious,
      disabled: !hasPrevious,
      shortcut: shortcuts?.previous,
    },
    { label: 'Next', icon: <ChevronDown />, onClick: onNext, disabled: !hasNext, shortcut: shortcuts?.next },
  ]
}

// A stable key per button, so the expand button keeps focus when its label flips
type KeyedAction = DrawerHeaderAction & { key?: string }

const fullScreenButton = (drawer: DrawerContextValue | null): KeyedAction[] => {
  if (!drawer?.toggleFullScreen) return []
  const onClick = drawer.toggleFullScreen
  return drawer.fullScreen
    ? [{ key: 'full-screen', label: 'Exit full screen', icon: <Minimize2 />, onClick }]
    : [{ key: 'full-screen', label: 'Expand to full screen', icon: <Maximize2 />, onClick }]
}

const closeButton = (drawer: DrawerContextValue | null): DrawerHeaderAction[] =>
  drawer ? [{ label: 'Close', icon: <X />, onClick: drawer.onClose }] : []

type HeaderTextProps = { title: ReactNode; secondLine?: ReactNode; isDialogTitle?: boolean }

const HeaderText = ({ title, secondLine, isDialogTitle }: HeaderTextProps): ReactElement => (
  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
    <Typography as={isDialogTitle ? DialogHeading : 'h2'} variant="paragraph-bold" className="min-w-0 leading-tight">
      <FittedTitle>{title}</FittedTitle>
    </Typography>
    {secondLine && (
      <div className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground tabular-nums">{secondLine}</div>
    )}
  </div>
)

const PositionAnnouncement = ({
  position,
  isVisible,
}: {
  position?: string
  isVisible?: boolean
}): ReactElement | null =>
  position ? (
    <span className={isVisible ? 'shrink-0 text-xs text-muted-foreground tabular-nums' : 'sr-only'} aria-live="polite">
      {position}
    </span>
  ) : null

const HeaderButtons = ({ buttons }: { buttons: KeyedAction[] }): ReactElement | null =>
  buttons.length > 0 ? (
    <ButtonGroup aria-label="Drawer actions" className="shrink-0">
      {buttons.map(({ key, ...button }) => (
        <HeaderButton key={key ?? button.label} {...button} />
      ))}
    </ButtonGroup>
  ) : null

/** Buttons sit in the row rather than over it, so the title always knows how much room it has. */
export const DrawerHeader = ({
  title,
  media,
  subtitle,
  status,
  onBack,
  navigation,
  actions = [],
}: DrawerHeaderProps): ReactElement => {
  const drawer = useDrawerContext()
  const registerHeader = drawer?.registerHeader

  // Layout effect, so the Drawer drops its fallback close before the first paint
  useLayoutEffect(() => registerHeader?.(), [registerHeader])

  const buttons = [
    ...backButton(onBack),
    ...navigationButtons(navigation),
    ...actions,
    ...fullScreenButton(drawer),
    ...closeButton(drawer),
  ]

  return (
    <header data-slot="drawer-header" className="flex items-center gap-3 px-6 pt-6">
      {media && <div className="flex shrink-0 items-center">{media}</div>}

      <HeaderText title={title} secondLine={status ?? subtitle} isDialogTitle={drawer?.titleNamesDialog} />

      <PositionAnnouncement position={navigation?.position} isVisible={drawer?.fullScreen} />

      <HeaderButtons buttons={buttons} />
    </header>
  )
}
