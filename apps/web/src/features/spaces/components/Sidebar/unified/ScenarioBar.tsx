import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import { ShadcnProvider } from '@safe-global/views/components/ui/ShadcnProvider'
import { useDarkMode } from '@/hooks/useDarkMode'
import { useIsBelowMd } from '@/hooks/useMediaQuery'
import { useRouter } from 'next/router'
import { AppRoutes } from '@/config/routes'
import { getMockSafes, getPersonalSafes, hasWorkspace, isInWorkspace, MOCK_SPACE_ID } from './fixtures'
import { PLAN_OPTIONS, useScenario, type Scenario, type WorkspaceId } from './scenario'

/** Whether the state bar is tucked away, kept across reloads and stories. */
const HIDDEN_KEY = 'unifiedSidebarPrototype.barHidden'

/** The status bar's "Prototype" button sends this to show or hide the panel. */
export const SCENARIO_TOGGLE_EVENT = 'unified-scenario-toggle'

type Option<T> = { value: T; label: string }

/** One row of the panel: a label, then a compact segmented control. */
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
  <>
    <span className="text-[11px] text-muted-foreground">{label}</span>
    <div role="radiogroup" aria-label={label} className="flex w-fit flex-wrap gap-0.5 rounded-[7px] bg-muted p-0.5">
      {options.map((option) => {
        const isSelected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-6 cursor-pointer rounded-[5px] px-2 text-xs whitespace-nowrap transition-colors',
              isSelected
                ? 'bg-background font-medium text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  </>
)

const LAYOUT_OPTIONS: Option<Scenario['layout']>[] = [
  { value: 'today', label: 'Today' },
  { value: 'filter', label: 'Updated' },
]
const SURFACE_OPTIONS: Option<Scenario['surface']>[] = [
  { value: 'greyPage', label: 'Grey page' },
  { value: 'whitePage', label: 'White page' },
]
const SAFE_NAV_OPTIONS: Option<Scenario['safeNav']>[] = [
  { value: 'sidebar', label: 'Own sidebar' },
  { value: 'tabs', label: 'Tabs' },
  { value: 'onePage', label: 'One page' },
]
const ACCOUNT_OPTIONS: Option<Scenario['account']>[] = [
  { value: 'real', label: 'Real wallet' },
  { value: 'out', label: 'Signed out' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'email', label: 'Email' },
  { value: 'emailWallet', label: 'Email + wallet' },
  { value: 'mismatch', label: 'Other wallet' },
]

const HYPERNATIVE_OPTIONS: Option<Scenario['hypernative']>[] = [
  { value: 'in', label: 'Logged in' },
  { value: 'out', label: 'Logged out' },
  { value: 'guard', label: 'Guard on' },
]
const WORKSPACE_OPTIONS: Option<WorkspaceId>[] = [
  { value: 'accounts', label: 'My accounts' },
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Starter' },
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

/** Dev-only controls to click through plan states without signing in. */
export const ScenarioBar = (): ReactElement | null => {
  const [scenario, update] = useScenario()
  const isDarkMode = useDarkMode()
  const isNarrow = useIsBelowMd()
  const hasStatusBar = scenario.surface === 'whitePage' && !isNarrow
  const [isMounted, setIsMounted] = useState(false)
  const [isMinimized, setIsMinimizedState] = useState(false)
  const setIsMinimized = useCallback((next: boolean) => {
    setIsMinimizedState(next)
    try {
      window.localStorage.setItem(HIDDEN_KEY, next ? 'true' : 'false')
    } catch {
      // Storage blocked: the choice lasts for this page view.
    }
  }, [])
  const router = useRouter()
  const panelRef = useRef<HTMLDivElement>(null)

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

  // Today's Workspace pages need sign-in, so Today opens the first Safe on its own, in today's Safe sidebar.
  const openView = (layout: Scenario['layout']) => {
    update({ layout })
    if (layout === 'filter') {
      // Updated opens on the Workspace's Home, or My accounts' Home, where the new shell starts.
      void router.push(
        isInWorkspace(scenario)
          ? { pathname: AppRoutes.spaces.index, query: { spaceId: MOCK_SPACE_ID } }
          : { pathname: AppRoutes.welcome.accounts, query: {} },
      )
      return
    }
    if (!router.pathname.startsWith(AppRoutes.spaces.index)) return
    // eslint-disable-next-line no-restricted-syntax -- today's Safe page without the Workspace, which would ask to sign in
    void router.push({ pathname: AppRoutes.home, query: { safe: getMockSafes(scenario.safes)[0].safe } })
  }

  // White page: the page goes near-white so white cards still lift off it; the chrome keeps a grey (see .whitePageChrome).
  useEffect(() => {
    const root = document.documentElement.style
    const { dataset } = document.documentElement
    if (scenario.layout === 'filter' && scenario.surface === 'whitePage') {
      dataset.shellSurface = 'whitePage'
      root.setProperty(
        '--color-background-main',
        'color-mix(in srgb, var(--color-background-default) 30%, var(--color-background-paper))',
      )
    } else {
      root.removeProperty('--color-background-main')
      delete dataset.shellSurface
    }
    return () => {
      root.removeProperty('--color-background-main')
      delete dataset.shellSurface
    }
  }, [scenario.layout, scenario.surface])

  useEffect(() => {
    setIsMounted(true)
    let stored: string | null = null
    try {
      stored = window.localStorage.getItem(HIDDEN_KEY)
    } catch {
      stored = null
    }
    // On phones the open sidebar sheet is modal, so a full bar on top of it couldn't be used anyway.
    setIsMinimizedState(stored === null ? window.matchMedia('(max-width: 767px)').matches : stored === 'true')
  }, [])

  // Backslash, or the status bar's button, hides and shows the bar, unless you are typing.
  useEffect(() => {
    const toggle = () =>
      setIsMinimizedState((hidden) => {
        try {
          window.localStorage.setItem(HIDDEN_KEY, hidden ? 'false' : 'true')
        } catch {
          // Storage blocked: the choice lasts for this page view.
        }
        return !hidden
      })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '\\' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      toggle()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener(SCENARIO_TOGGLE_EVENT, toggle)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(SCENARIO_TOGGLE_EVENT, toggle)
    }
  }, [])

  useEffect(() => {
    if (isMinimized) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (!target || panelRef.current?.contains(target)) return
      if (target.closest('[data-testid="unified-status-scenario"], [data-testid="unified-scenario-show"]')) return
      setIsMinimized(true)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [isMinimized, setIsMinimized])

  if (!isMounted) return null

  return createPortal(
    <ShadcnProvider dark={isDarkMode}>
      {isMinimized ? (
        // White page on desktop has the button in its status bar instead.
        !hasStatusBar && (
          <Button
            size="xs"
            variant="outline"
            className="fixed right-3 bottom-3 z-[var(--z-overlay)]"
            onClick={() => setIsMinimized(false)}
            title={'Show the prototype panel (\\)'}
            data-testid="unified-scenario-show"
          >
            <SlidersHorizontal aria-hidden />
            Prototype
            <kbd className="rounded border border-border px-1 font-mono text-[10px] text-muted-foreground">{'\\'}</kbd>
          </Button>
        )
      ) : (
        <div
          ref={panelRef}
          role="toolbar"
          aria-label="Prototype"
          className={cn(
            'fixed left-1/2 z-[var(--z-overlay)] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-2 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg',
            hasStatusBar ? 'bottom-10' : 'bottom-3',
          )}
          data-testid="unified-scenario-bar"
        >
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-xs font-medium">
              <SlidersHorizontal className="size-3.5 text-muted-foreground" aria-hidden />
              Prototype
            </span>
            <button
              type="button"
              className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => setIsMinimized(true)}
              aria-label="Close the prototype panel"
              title={'Close (\\)'}
              data-testid="unified-scenario-hide"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5">
            <Segment label="View" options={LAYOUT_OPTIONS} value={scenario.layout} onChange={openView} />
            <Segment
              label="Surface"
              options={SURFACE_OPTIONS}
              value={scenario.surface}
              onChange={(surface) => update({ surface })}
            />
            <Segment
              label="Safe pages"
              options={SAFE_NAV_OPTIONS}
              value={scenario.safeNav}
              onChange={(safeNav) => update({ safeNav })}
            />
            <Segment
              label="Account"
              options={ACCOUNT_OPTIONS}
              value={scenario.account}
              onChange={(account) => update({ account })}
            />
            <Segment
              label="Hypernative"
              options={HYPERNATIVE_OPTIONS}
              value={scenario.hypernative}
              onChange={(hypernative) => update({ hypernative })}
            />
            <Segment
              label="Workspace"
              options={WORKSPACE_OPTIONS}
              value={isInWorkspace(scenario) ? scenario.tier : 'accounts'}
              onChange={openWorkspace}
            />
            <Segment label="Plan" options={PLAN_OPTIONS} value={scenario.plan} onChange={(plan) => update({ plan })} />
            <Segment
              label="Safes"
              options={SAFE_OPTIONS}
              value={scenario.safes}
              onChange={(safes) => update({ safes })}
            />
            <Segment label="Role" options={ROLE_OPTIONS} value={scenario.role} onChange={(role) => update({ role })} />
          </div>
        </div>
      )}
    </ShadcnProvider>,
    document.body,
  )
}
