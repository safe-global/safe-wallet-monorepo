import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { useRouter } from 'next/router'
import { formatDistanceToNowStrict } from 'date-fns'
import { SlidersHorizontal, SquareTerminal } from 'lucide-react'
import { useChainsGetIndexingStatusV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { Switch } from '@safe-global/views/components/ui/switch'
import type { SidebarDeveloperItemConfig } from '@safe-global/views/features/spaces/components/Sidebar/types'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { IS_PRODUCTION, STATUS_PAGE_URL } from '@/config/constants'
import { LS_KEY } from '@/config/gateway'
import useChainId from '@/hooks/useChainId'
import { useCurrentChain } from '@/hooks/useChains'
import useLocalStorage from '@/services/local-storage/useLocalStorage'
import { reloadPage } from '@/utils/navigation'
import { sidebarDeveloperGroup } from '../developerItems'
import { SCENARIO_TOGGLE_EVENT } from './ScenarioBar'
import { useShell } from './useShell'

const POLL_INTERVAL = 1000 * 60
const MIN_LOADING_MS = 700
const BLOCKS = [0, 1, 2]
const MAX_SYNC_DELAY = 1000 * 60 * 5

type SyncStatus = 'synced' | 'slow' | 'outOfSync'

const SyncState = (): ReactElement | null => {
  const chainId = useChainId()
  const chain = useCurrentChain()
  const { data } = useChainsGetIndexingStatusV1Query(
    { chainId },
    { pollingInterval: POLL_INTERVAL, skipPollingIfUnfocused: true },
  )
  if (!data) return null

  const status: SyncStatus = data.synced ? 'synced' : Date.now() - data.lastSync > MAX_SYNC_DELAY ? 'slow' : 'outOfSync'
  const label = { synced: 'Synced', slow: 'Network delays', outOfSync: 'Out of sync' }[status]
  const age = formatDistanceToNowStrict(data.lastSync, { addSuffix: true })

  return (
    <a
      href={STATUS_PAGE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={css.statusItem}
      aria-label={`${label} with ${chain?.chainName ?? 'the blockchain'} ${age}. Open the status page`}
      data-testid="unified-status-sync"
    >
      <span className={css.statusDot} data-status={status} aria-hidden />
      {label} {age}
      {chain && <span className="text-muted-foreground">· {chain.chainName}</span>}
    </a>
  )
}

/** Hosts one developer entry's state and dialog, so the dialog outlives the menu that opened it. */
const DeveloperItemHost = ({
  config,
  isRequested,
  onHandled,
}: {
  config: SidebarDeveloperItemConfig
  isRequested: boolean
  onHandled: () => void
}): ReactNode => {
  const { onSelect, dialog } = config.useItemState()
  useEffect(() => {
    if (!isRequested) return
    onSelect()
    onHandled()
  }, [isRequested, onSelect, onHandled])
  return dialog ?? null
}

/** Developers only: the gateway this build talks to, the switch to change it, and the developer tools. */
const DeveloperMenu = (): ReactElement | null => {
  const [isProdGateway = false, setIsProdGateway] = useLocalStorage<boolean>(LS_KEY)
  const [isOpen, setIsOpen] = useState(false)
  const [requested, setRequested] = useState<string | null>(null)
  const clearRequest = useCallback(() => setRequested(null), [])
  if (IS_PRODUCTION) return null

  const onToggleGateway = (checked: boolean) => {
    setIsProdGateway(checked)
    setTimeout(reloadPage, 300)
  }

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          render={<button type="button" className={css.statusItem} data-testid="unified-status-developer" />}
        >
          <SquareTerminal aria-hidden />
          Gateway
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className={cn('w-60 p-1', css.refinedMenu)}>
          <p className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">Developer</p>
          <label className={css.devMenuRow}>
            Use prod CGW
            <Switch checked={isProdGateway} onCheckedChange={onToggleGateway} />
          </label>
          {sidebarDeveloperGroup.items.map((config) => (
            <button
              key={config.id}
              type="button"
              className={css.devMenuRow}
              onClick={() => {
                setIsOpen(false)
                setRequested(config.id)
              }}
            >
              <span className="flex items-center gap-2">
                <config.icon aria-hidden />
                {config.label}
              </span>
            </button>
          ))}
        </PopoverContent>
      </Popover>
      {sidebarDeveloperGroup.items.map((config) => (
        <DeveloperItemHost
          key={config.id}
          config={config}
          isRequested={requested === config.id}
          onHandled={clearRequest}
        />
      ))}
    </>
  )
}

/** True while a page loads: on route changes, and on the prototype's own page switches. Shown for at least 700ms. */
const usePageLoading = (pageKey: string): boolean => {
  const { events } = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const isFirstKey = useRef(true)

  const start = useCallback(() => {
    clearTimeout(hideTimer.current)
    setIsLoading(true)
  }, [])
  const stop = useCallback(() => {
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setIsLoading(false), MIN_LOADING_MS)
  }, [])

  useEffect(() => {
    if (!events) return
    events.on('routeChangeStart', start)
    events.on('routeChangeComplete', stop)
    events.on('routeChangeError', stop)
    return () => {
      events.off('routeChangeStart', start)
      events.off('routeChangeComplete', stop)
      events.off('routeChangeError', stop)
    }
  }, [events, start, stop])

  useEffect(() => {
    if (isFirstKey.current) {
      isFirstKey.current = false
      return
    }
    start()
    stop()
  }, [pageKey, start, stop])

  useEffect(() => () => clearTimeout(hideTimer.current), [])
  return isLoading
}

const PageLoader = (): ReactElement => {
  const shell = useShell()
  const isLoading = usePageLoading(`${shell.workspace.id}:${shell.safe ?? ''}:${shell.pageKey ?? ''}`)
  return (
    <span
      className={css.pageLoader}
      data-loading={isLoading || undefined}
      role="status"
      aria-live="polite"
      data-testid="unified-page-loader"
    >
      <span className={css.blockRow} aria-hidden>
        {BLOCKS.map((block) => (
          <span key={block} className={css.block} />
        ))}
      </span>
      {isLoading ? 'Loading' : ''}
    </span>
  )
}

/**
 * White page: a thin strip under the page, like a desktop app's status bar, with system state on the right.
 * The page above ends in a rounded corner, so it reads as a window of its own.
 */
export const StatusBar = ({ isRail, isFullWidth }: { isRail: boolean; isFullWidth?: boolean }): ReactElement => {
  useEffect(() => {
    const { style } = document.body
    style.paddingBottom = 'var(--shell-status-height, 32px)'
    return () => {
      style.paddingBottom = ''
    }
  }, [])

  return (
    <footer
      className={cn(
        'pointer-events-auto',
        css.statusBar,
        css.whitePageChrome,
        isRail && css.statusBarRail,
        isFullWidth && css.statusBarFull,
      )}
      data-testid="unified-status-bar"
    >
      <PageLoader />
      <span className="flex-1" />
      <button
        type="button"
        className={css.statusItem}
        onClick={() => window.dispatchEvent(new Event(SCENARIO_TOGGLE_EVENT))}
        title={'Show or hide the prototype states (\\)'}
        data-testid="unified-status-scenario"
      >
        <SlidersHorizontal aria-hidden />
        Prototype
      </button>
      <DeveloperMenu />
      <SyncState />
    </footer>
  )
}
