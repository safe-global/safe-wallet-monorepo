import { useEffect, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { Minus, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { ShadcnProvider } from '@safe-global/views/components/ui/ShadcnProvider'
import { useAppDispatch } from '@/store'
import { setDarkMode } from '@/store/settingsSlice'
import { useDarkMode } from '@/hooks/useDarkMode'
import { useRouter } from 'next/router'
import { AppRoutes } from '@/config/routes'
import { getPersonalSafes, hasWorkspace, isInWorkspace, MOCK_SPACE_ID } from './fixtures'
import { PLAN_OPTIONS, turnPrototypeOff, useScenario, type Scenario, type WorkspaceId } from './scenario'

type Option<T> = { value: T; label: string }

const Segment = <T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
}): ReactElement => (
  <div role="radiogroup" aria-label={label} className="flex items-center gap-1">
    <span className="pr-1 text-xs text-muted-foreground">{label}</span>
    {options.map((option) => (
      <Button
        key={option.value}
        size="xs"
        variant={option.value === value ? 'default' : 'ghost'}
        role="radio"
        aria-checked={option.value === value}
        onClick={() => onChange(option.value)}
      >
        {option.label}
      </Button>
    ))}
  </div>
)

const LAYOUT_OPTIONS: Option<Scenario['layout']>[] = [
  { value: 'today', label: 'Today' },
  { value: 'filter', label: 'New shell' },
]
const BRAND_OPTIONS: Option<Scenario['brand']>[] = [
  { value: 'wordmark', label: 'Safe wordmark' },
  { value: 'workspace', label: 'Workspace and plan' },
]
const SIDEBAR_STYLE_OPTIONS: Option<Scenario['sidebarStyle']>[] = [
  { value: 'current', label: 'Current' },
  { value: 'refined', label: 'Refined' },
]
const GROUPING_OPTIONS: Option<Scenario['grouping']>[] = [
  { value: 'current', label: 'Current' },
  { value: 'byJob', label: 'By job' },
]
const SAFE_NAV_OPTIONS: Option<Scenario['safeNav']>[] = [
  { value: 'sidebar', label: 'Own sidebar' },
  { value: 'filter', label: 'Filters the sidebar' },
]
const WORKSPACE_OPTIONS: Option<WorkspaceId>[] = [
  { value: 'accounts', label: 'My accounts' },
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
  { value: 'business', label: 'Business' },
  { value: 'enterprise', label: 'Enterprise' },
]
const SAFE_OPTIONS: Option<Scenario['safes']>[] = [
  { value: 1, label: '1' },
  { value: 3, label: '3' },
  { value: 12, label: '12' },
]
const ROLE_OPTIONS: Option<Scenario['role']>[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'member', label: 'Member' },
]
const THEME_OPTIONS: Option<'light' | 'dark'>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]
const VIEWPORT_OPTIONS: Option<Scenario['viewport']>[] = [
  { value: 'desktop', label: 'Desktop' },
  { value: 'mobile', label: 'Mobile' },
]

/** Mobile view reloads the current page in a phone-sized frame; the frame follows the bar through localStorage. */
const MobileFrame = (): ReactElement => (
  <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center bg-background/90 pb-24">
    <iframe
      title="Mobile view"
      src={window.location.href}
      className="h-[812px] max-h-[calc(100dvh-8rem)] w-[375px] rounded-3xl border-8 border-foreground bg-background"
    />
  </div>
)

/** Dev-only controls to click through plan states without signing in. Not rendered inside the mobile frame. */
export const ScenarioBar = (): ReactElement | null => {
  const [scenario, update] = useScenario()
  const dispatch = useAppDispatch()
  const isDarkMode = useDarkMode()
  const [isTopWindow, setIsTopWindow] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const router = useRouter()

  // Each side opens where it starts: the Workspace on All Safes, My accounts on its first Safe.
  const openWorkspace = (id: WorkspaceId) => {
    const isWorkspace = id !== 'accounts'
    update(
      isWorkspace
        ? { context: 'workspace', tier: id, ...(hasWorkspace(scenario.plan) ? {} : { plan: 'paid' as const }) }
        : { context: 'accounts' },
    )
    void router.push(
      isWorkspace
        ? { pathname: AppRoutes.spaces.index, query: { spaceId: MOCK_SPACE_ID } }
        : // eslint-disable-next-line no-restricted-syntax -- My accounts is outside the Workspace, so the link drops spaceId
          { pathname: AppRoutes.home, query: { safe: getPersonalSafes(scenario.safes)[0].safe } },
    )
  }

  useEffect(() => {
    setIsTopWindow(window.self === window.top)
    // On phones the open sidebar sheet is modal, so a full bar on top of it couldn't be used anyway.
    setIsMinimized(window.matchMedia('(max-width: 767px)').matches)
  }, [])

  if (!isTopWindow) return null

  return createPortal(
    <ShadcnProvider dark={isDarkMode}>
      {scenario.viewport === 'mobile' && <MobileFrame />}
      {isMinimized ? (
        <Button
          size="xs"
          variant="outline"
          className="fixed bottom-3 right-3 z-[var(--z-overlay)]"
          onClick={() => setIsMinimized(false)}
        >
          <SlidersHorizontal aria-hidden />
          Prototype states
        </Button>
      ) : (
        <div
          role="toolbar"
          aria-label="Prototype states"
          className="fixed bottom-3 left-1/2 z-[var(--z-overlay)] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-border bg-popover px-3 py-2 text-popover-foreground shadow-md"
          data-testid="unified-scenario-bar"
        >
          <Segment
            label="Layout"
            options={LAYOUT_OPTIONS}
            value={scenario.layout}
            onChange={(layout) => update({ layout })}
          />
          <Segment
            label="Workspace"
            options={WORKSPACE_OPTIONS}
            value={isInWorkspace(scenario) ? scenario.tier : 'accounts'}
            onChange={openWorkspace}
          />
          <Segment
            label="Logo"
            options={BRAND_OPTIONS}
            value={scenario.brand}
            onChange={(brand) => update({ brand })}
          />
          <Segment
            label="Sidebar"
            options={SIDEBAR_STYLE_OPTIONS}
            value={scenario.sidebarStyle}
            onChange={(sidebarStyle) => update({ sidebarStyle })}
          />
          <Segment
            label="Grouping"
            options={GROUPING_OPTIONS}
            value={scenario.grouping}
            onChange={(grouping) => update({ grouping })}
          />
          <Segment
            label="Picked Safe"
            options={SAFE_NAV_OPTIONS}
            value={scenario.safeNav}
            onChange={(safeNav) => update({ safeNav })}
          />
          <Segment label="Plan" options={PLAN_OPTIONS} value={scenario.plan} onChange={(plan) => update({ plan })} />
          <Segment
            label="Safes"
            options={SAFE_OPTIONS}
            value={scenario.safes}
            onChange={(safes) => update({ safes })}
          />
          <Segment label="Role" options={ROLE_OPTIONS} value={scenario.role} onChange={(role) => update({ role })} />
          <Segment
            label="Theme"
            options={THEME_OPTIONS}
            value={isDarkMode ? 'dark' : 'light'}
            onChange={(theme) => dispatch(setDarkMode(theme === 'dark'))}
          />
          <Segment
            label="Viewport"
            options={VIEWPORT_OPTIONS}
            value={scenario.viewport}
            onChange={(viewport) => update({ viewport })}
          />
          <Button size="xs" variant="ghost" onClick={() => setIsMinimized(true)} aria-label="Minimise">
            <Minus aria-hidden />
          </Button>
          <Button size="xs" variant="ghost" onClick={turnPrototypeOff} aria-label="Turn the prototype off">
            <X aria-hidden />
          </Button>
        </div>
      )}
    </ShadcnProvider>,
    document.body,
  )
}
