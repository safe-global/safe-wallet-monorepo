import type { MouseEvent, ReactElement, ReactNode } from 'react'
import { useMemo } from 'react'
import { Search, Bell, Wallet, Layers } from 'lucide-react'
import { isAddress } from 'ethers'
import { Button } from '@safe-global/views/components/ui/button'
import IconAction from '@safe-global/views/components/common/IconAction'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { cn } from '@safe-global/views/utils/cn'
import Identicon from '@safe-global/views/components/common/Identicon'
import Track from '@/components/common/Track'
import { OVERVIEW_EVENTS, OVERVIEW_LABELS } from '@/services/analytics/events/overview'
import { BATCH_EVENTS } from '@/services/analytics/events/batching'
import BatchTooltip from '@/features/batching/public/components/BatchTooltip'

export interface HeaderNavigationProps {
  /**
   * Wallet address to display (will be truncated)
   */
  walletAddress: string
  /**
   * ENS name to display instead of truncated address
   */
  walletEns?: string
  /**
   * Whether a wallet is connected
   */
  isConnected?: boolean
  /**
   * Wallet provider icon (SVG string or data URI from onboard)
   */
  walletIcon?: string
  /**
   * Wallet provider label (e.g. "MetaMask", "WalletConnect")
   */
  walletLabel?: string
  /**
   * Number of unread messages
   */
  messages?: number
  /**
   * Whether to show the search button
   */
  showSearch?: boolean
  /**
   * Callback when search button is clicked
   */
  onSearchClick?: () => void
  /**
   * Callback when notifications button is clicked
   */
  onNotificationsClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /**
   * Callback when wallet button is clicked
   */
  onWalletClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /** Slot for WalletConnect widget (renders its own button + popup) */
  walletConnectSlot?: ReactNode
  /** Whether to show the Batch button */
  showBatch?: boolean
  /** Batch button callback */
  onBatchClick?: () => void
  /** Number of items in the draft batch (shown as badge) */
  batchCount?: number
  /** Drops the wallet's name, leaving its icon, where the bar has no room for it */
  isCompact?: boolean
  /** Prototype only: wraps the wallet chip, so the unified shell can swap it for its mock account */
  renderWallet?: (walletChip: ReactElement) => ReactNode
}

/**
 * HeaderNavigation component displays navigation actions with icons
 * for search, notifications, and wallet address.
 */
export function HeaderNavigation({
  walletAddress,
  walletEns,
  isConnected = false,
  walletIcon,
  walletLabel,
  messages = 0,
  showSearch = false,
  onSearchClick,
  onNotificationsClick,
  onWalletClick,
  walletConnectSlot,
  showBatch = false,
  onBatchClick,
  batchCount = 0,
  isCompact = false,
  renderWallet,
}: HeaderNavigationProps) {
  const truncatedAddress =
    walletAddress.length > 12 ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` : walletAddress

  const walletDisplayName = walletEns || truncatedAddress

  const providerIconSrc = useMemo(() => {
    if (!walletIcon) return null
    return walletIcon.startsWith('data:') ? walletIcon : `data:image/svg+xml;utf8,${encodeURIComponent(walletIcon)}`
  }, [walletIcon])

  const walletChip = (
    <Track label={OVERVIEW_LABELS.top_bar} {...OVERVIEW_EVENTS.OPEN_ONBOARD}>
      <div className="flex items-center rounded-lg bg-muted">
        <Button
          variant="ghost"
          size="chip"
          onClick={onWalletClick}
          className="m-1"
          aria-label={isConnected ? `Wallet ${walletDisplayName}` : 'Connect wallet'}
          data-testid={isConnected ? 'open-account-center' : 'connect-wallet-btn'}
        >
          {isConnected && isAddress(walletAddress) ? (
            <div className="relative shrink-0">
              <Identicon address={walletAddress} size={24} />
              {providerIconSrc && (
                <img
                  src={providerIconSrc}
                  alt={`${walletLabel ?? 'Wallet'} logo`}
                  className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-card bg-background p-px"
                />
              )}
            </div>
          ) : (
            <Wallet className="size-5 text-muted-foreground" strokeWidth={ICON_STROKE} />
          )}
          {!isCompact && (
            <span className="text-xs text-muted-foreground font-normal">
              {isConnected ? walletDisplayName : 'Connect Wallet'}
            </span>
          )}
        </Button>
      </div>
    </Track>
  )

  return (
    <div className={cn('flex items-center gap-1')}>
      {/* TODO: Global search button */}
      {showSearch && (
        <div className="flex items-center rounded-lg bg-muted">
          <IconAction onClick={onSearchClick} aria-label="Search">
            <Search className="size-5 text-muted-foreground" strokeWidth={ICON_STROKE} />
          </IconAction>
        </div>
      )}

      <div className="relative flex items-center rounded-lg bg-muted" data-testid="notifications-center">
        <IconAction onClick={onNotificationsClick} aria-label="Notifications">
          <Bell className="size-5 text-muted-foreground" strokeWidth={ICON_STROKE} />
        </IconAction>

        {messages > 0 && (
          <span
            className="absolute z-10 flex items-center justify-center rounded-full bg-[rgba(18,255,128,0.1)] text-[10px] font-medium leading-none text-secondary-foreground min-w-[18px] h-[18px] px-1 -top-[2px] -right-[4px]"
            aria-label={`${messages} unread messages`}
          >
            {messages > 99 ? '99+' : messages}
          </span>
        )}
      </div>

      {walletConnectSlot}

      {showBatch && (
        <BatchTooltip>
          <Track {...BATCH_EVENTS.BATCH_SIDEBAR_OPEN} label={batchCount}>
            <div className="relative flex items-center rounded-lg bg-muted" data-track="batching: Batch sidebar open">
              <IconAction onClick={onBatchClick} aria-label="Batch transactions">
                <Layers className="size-5 text-muted-foreground" strokeWidth={ICON_STROKE} />
              </IconAction>

              {batchCount > 0 && (
                <span
                  className="absolute z-10 flex items-center justify-center rounded-full bg-[rgba(18,255,128,0.1)] text-[10px] font-medium leading-none text-secondary-foreground min-w-[18px] h-[18px] px-1 -top-[2px] -right-[4px]"
                  aria-label={`${batchCount} batched transactions`}
                >
                  {batchCount > 99 ? '99+' : batchCount}
                </span>
              )}
            </div>
          </Track>
        </BatchTooltip>
      )}

      {renderWallet ? renderWallet(walletChip) : walletChip}
    </div>
  )
}
