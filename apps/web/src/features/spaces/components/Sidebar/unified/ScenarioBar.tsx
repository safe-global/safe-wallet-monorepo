import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { Minus, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import { ShadcnProvider } from '@safe-global/views/components/ui/ShadcnProvider'
import { useDarkMode } from '@/hooks/useDarkMode'
import { useRouter } from 'next/router'
import { AppRoutes } from '@/config/routes'
import { getMockSafes, getPersonalSafes, hasWorkspace, isInWorkspace, MOCK_SPACE_ID } from './fixtures'
import { PLAN_OPTIONS, turnPrototypeOff, useScenario, type Scenario, type WorkspaceId } from './scenario'

/** Whether the state bar is tucked away, kept across reloads and stories. */
const HIDDEN_KEY = 'unifiedSidebarPrototype.barHidden'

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
  { value: 'filter', label: 'Updated' },
]
const SURFACE_OPTIONS: Option<Scenario['surface']>[] = [
  { value: 'greyPage', label: 'Grey page' },
  { value: 'whitePage', label: 'White page' },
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

  // Backslash hides and shows the bar, unless you are typing.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '\\' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      setIsMinimizedState((hidden) => {
        try {
          window.localStorage.setItem(HIDDEN_KEY, hidden ? 'false' : 'true')
        } catch {
          // Storage blocked: the choice lasts for this page view.
        }
        return !hidden
      })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (!isMounted) return null

  return createPortal(
    <ShadcnProvider dark={isDarkMode}>
      {isMinimized ? (
        <Button
          size="xs"
          variant="outline"
          className={cn(
            'fixed right-3 z-[var(--z-overlay)]',
            scenario.surface === 'whitePage' ? 'bottom-11' : 'bottom-3',
          )}
          onClick={() => setIsMinimized(false)}
          title={'Show the prototype states (\\)'}
          data-testid="unified-scenario-show"
        >
          <SlidersHorizontal aria-hidden />
          Prototype states
          <kbd className="rounded border border-border px-1 font-mono text-[10px] text-muted-foreground">{'\\'}</kbd>
        </Button>
      ) : (
        <div
          role="toolbar"
          aria-label="Prototype states"
          className="fixed bottom-3 left-1/2 z-[var(--z-overlay)] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-border bg-popover px-3 py-2 text-popover-foreground shadow-md"
          data-testid="unified-scenario-bar"
        >
          <Segment label="View" options={LAYOUT_OPTIONS} value={scenario.layout} onChange={openView} />
          <Segment
            label="Surface"
            options={SURFACE_OPTIONS}
            value={scenario.surface}
            onChange={(surface) => update({ surface })}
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
          <Button
            size="xs"
            variant="ghost"
            onClick={() => setIsMinimized(true)}
            title={'Hide (\\)'}
            data-testid="unified-scenario-hide"
          >
            <Minus aria-hidden />
            Hide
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
