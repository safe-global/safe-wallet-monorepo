import { useEffect, type ReactElement } from 'react'
import { formatDistanceToNowStrict } from 'date-fns'
import { useChainsGetIndexingStatusV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { IS_PRODUCTION, STATUS_PAGE_URL } from '@/config/constants'
import { LS_KEY } from '@/config/gateway'
import useChainId from '@/hooks/useChainId'
import { useCurrentChain } from '@/hooks/useChains'
import useLocalStorage from '@/services/local-storage/useLocalStorage'

const POLL_INTERVAL = 1000 * 60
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

/** Developers only: which Client Gateway this build talks to. */
const GatewayState = (): ReactElement | null => {
  const [isProdGateway = false] = useLocalStorage<boolean>(LS_KEY)
  if (IS_PRODUCTION) return null
  return (
    <span className={css.statusItem} data-testid="unified-status-gateway">
      {isProdGateway ? 'Prod gateway' : 'Staging gateway'}
    </span>
  )
}

/**
 * White page: a thin strip under the page, like a desktop app's status bar, with system state on the right.
 * The page above ends in a rounded corner, so it reads as a window of its own.
 */
export const StatusBar = ({ isRail }: { isRail: boolean }): ReactElement => {
  useEffect(() => {
    const { style } = document.body
    style.paddingBottom = 'var(--shell-status-height, 32px)'
    return () => {
      style.paddingBottom = ''
    }
  }, [])

  return (
    <footer
      className={cn('pointer-events-auto', css.statusBar, css.whitePageChrome, isRail && css.statusBarRail)}
      data-testid="unified-status-bar"
    >
      <span className="flex-1" />
      <GatewayState />
      <SyncState />
    </footer>
  )
}
