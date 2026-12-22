import { useState } from 'react'
import { AppRoutes } from '@/config/routes'
import { useCurrentChain } from '@/hooks/useChains'
import { ArrowUpRight, Check, Copy, LifeBuoy, Share2, Trash2 } from 'lucide-react'
import { Drawer } from '@safe-global/views/components/common/Drawer/Drawer'
import { DrawerActions } from '@safe-global/views/components/common/Drawer/components/DrawerActions'
import { DrawerBody } from '@safe-global/views/components/common/Drawer/components/DrawerBody'
import { DrawerFooter } from '@safe-global/views/components/common/Drawer/components/DrawerFooter'
import { DrawerHeader } from '@safe-global/views/components/common/Drawer/components/DrawerHeader'
import { DrawerList } from '@safe-global/views/components/common/Drawer/components/DrawerList'
import { DrawerSection } from '@safe-global/views/components/common/Drawer/components/DrawerSection'
import { Badge } from '@safe-global/views/components/ui/badge'
import { formatApy } from '../../copy'
import type { Opportunity } from '../../types'
import { earnFor } from '../earn'
import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import BookmarkIcon from '@/public/images/apps/bookmark.svg'
import BookmarkedIcon from '@/public/images/apps/bookmarked.svg'
import { isOptimizedForBatchTransactions } from '@/components/safe-apps/utils'
import { trackSafeAppEvent } from '@/services/analytics'
import { SAFE_APPS_EVENTS } from '@/services/analytics/events/safeApps'
import { shareParam, type AppRow } from '../catalogue'
import { APPS_V1_COPY } from '../copy'
import { AppIcon, NetworkLogos } from './AppParts'
import { SellingPointsList } from './SellingPoints'

const COPY = APPS_V1_COPY
const PREVIEW = APPS_V1_COPY.preview

const hostOf = (url: string) => {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

const SupportBlock = ({ row }: { row: AppRow }) => {
  const app = row.app
  const links = [
    ...(app?.developerWebsite ? [{ label: hostOf(app.developerWebsite), url: app.developerWebsite }] : []),
    ...(app?.socialProfiles ?? []).map((link) => ({
      label: link.platform.charAt(0) + link.platform.slice(1).toLowerCase(),
      url: link.url,
    })),
  ]
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-muted p-4" data-testid="app-support">
      <div className="flex gap-3">
        <LifeBuoy className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="flex flex-col gap-0.5">
          <Typography variant="paragraph-small-medium">{PREVIEW.support.title}</Typography>
          <Typography variant="paragraph-small" color="muted">
            {row.custom ? PREVIEW.support.custom : PREVIEW.support.body(row.name)}
          </Typography>
        </div>
      </div>
      {links.length > 0 && (
        <div className="flex flex-wrap gap-2 pl-7">
          {links.map((link) => (
            <Button
              key={link.url}
              variant="outline"
              size="sm"
              render={<a href={link.url} target="_blank" rel="noopener noreferrer" />}
            >
              {link.label}
              <ArrowUpRight />
            </Button>
          ))}
        </div>
      )}
    </section>
  )
}

const WebsiteLink = ({ url }: { url: string }) => {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    void navigator.clipboard?.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <span className="flex min-w-0 items-center justify-end gap-1">
      <a href={url} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">
        {hostOf(url)}
      </a>
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={copy}
        aria-label={copied ? PREVIEW.copied : PREVIEW.copyWebsite}
        data-testid="preview-copy-website"
      >
        {copied ? <Check /> : <Copy />}
      </Button>
    </span>
  )
}

const appDetails = (row: AppRow, chainName: (chainId: string) => string) => {
  const app = row.app
  return [
    {
      label: PREVIEW.networks,
      content: (
        <span className="flex justify-end">
          <NetworkLogos chainIds={row.chainIds} chainName={chainName} />
        </span>
      ),
    },
    {
      label: PREVIEW.batch,
      content: (
        <Tooltip delay={150}>
          <TooltipTrigger render={<span className="cursor-help underline decoration-dotted underline-offset-4" />}>
            {app && isOptimizedForBatchTransactions(app) ? PREVIEW.supported : PREVIEW.notSupported}
          </TooltipTrigger>
          <TooltipContent className="max-w-64">{COPY.batch.hint}</TooltipContent>
        </Tooltip>
      ),
    },
    ...(app?.url ? [{ label: PREVIEW.website, content: <WebsiteLink url={app.url} /> }] : []),
  ]
}

const EarnCallout = ({ row, onDeposit }: { row: AppRow; onDeposit?: (item: Opportunity) => void }) => {
  const opportunity = earnFor(row)
  if (!opportunity || !onDeposit) {
    return null
  }
  return (
    <div className="flex items-center gap-3 rounded-lg bg-muted p-3" data-testid="app-earn-callout">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium text-foreground">{COPY.earn.callout(opportunity.asset)}</span>
        <span className="text-sm text-muted-foreground">
          {COPY.earn.calloutBody(formatApy(opportunity.apy), row.name)}
        </span>
      </span>
      <Button size="sm" onClick={() => onDeposit(opportunity)} data-testid="app-earn-deposit">
        {COPY.earn.deposit}
      </Button>
    </div>
  )
}

const PreviewBody = ({
  row,
  chainName,
  currentChainId,
  onDeposit,
}: {
  row: AppRow
  chainName: (chainId: string) => string
  currentChainId: string
  onDeposit?: (item: Opportunity) => void
}) => {
  const app = row.app
  const isAvailable = row.chainIds.includes(currentChainId)

  return (
    <div className="flex flex-col gap-6 pb-6" data-testid="app-preview">
      {!isAvailable && (
        <Badge variant="warning" data-testid="app-unavailable">
          {PREVIEW.unavailable(chainName(currentChainId))}
        </Badge>
      )}
      <Typography variant="paragraph-small" color="muted">
        {row.about ?? (app?.description || row.does)}
      </Typography>

      <EarnCallout row={row} onDeposit={onDeposit} />

      {app && app.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {app.tags.map((tag) => (
            <Badge key={tag} variant="subtle">
              {tag}
            </Badge>
          ))}
        </div>
      )}

      <DrawerSection title={PREVIEW.details}>
        <DrawerList items={appDetails(row, chainName)} />
      </DrawerSection>

      <DrawerSection title={COPY.whySafe} collapsible>
        <SellingPointsList />
      </DrawerSection>

      <SupportBlock row={row} />
    </div>
  )
}

const useShareAction = (row: AppRow) => {
  const chain = useCurrentChain()
  const [copied, setCopied] = useState(false)
  return {
    label: copied ? PREVIEW.copied : PREVIEW.share,
    icon: copied ? <Check /> : <Share2 />,
    onClick: () => {
      const query = new URLSearchParams({ app: shareParam(row), ...(chain ? { chain: chain.shortName } : {}) })
      void navigator.clipboard?.writeText(`${window.location.origin}${AppRoutes.apps.index}?${query}`)
      trackSafeAppEvent(SAFE_APPS_EVENTS.COPY_SHARE_URL, row.custom ? row.app?.url : row.name)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    },
  }
}

const PreviewHeader = ({
  row,
  list,
  pinned,
  onTogglePin,
  onNavigate,
  onRemove,
}: {
  row: AppRow
  list: AppRow[]
  pinned: boolean
  onTogglePin: () => void
  onNavigate: (row: AppRow) => void
  onRemove?: () => void
}) => {
  const share = useShareAction(row)
  const index = list.findIndex((item) => item.id === row.id)
  const actions = [
    ...(row.custom
      ? onRemove
        ? [{ label: PREVIEW.remove, icon: <Trash2 />, onClick: onRemove }]
        : []
      : [
          {
            label: pinned ? COPY.unpin(row.name) : COPY.pin(row.name),
            icon: pinned ? <BookmarkedIcon className="fill-current" /> : <BookmarkIcon />,
            onClick: onTogglePin,
            pressed: pinned,
          },
        ]),
    share,
  ]

  return (
    <DrawerHeader
      media={<AppIcon row={row} size={40} />}
      title={row.name}
      subtitle={row.custom ? PREVIEW.custom : COPY.jobs[row.job]}
      actions={actions}
      navigation={{
        onPrevious: () => onNavigate(list[index - 1]),
        onNext: () => onNavigate(list[index + 1]),
        hasPrevious: index > 0,
        hasNext: index >= 0 && index < list.length - 1,
      }}
    />
  )
}

/** DES-201 prototype: a Safe App's preview on the shared Drawer, with Open Safe App in the footer. */
export const AppPreviewDrawer = ({
  row,
  list,
  isPinned,
  onTogglePin,
  onNavigate,
  onOpen,
  onClose,
  chainName,
  currentChainId,
  hasSafe,
  onCreateSafe,
  onTryDemo,
  onRemove,
  onDeposit,
}: {
  row: AppRow | null
  list: AppRow[]
  isPinned: (row: AppRow) => boolean
  onTogglePin: (row: AppRow) => void
  onNavigate: (row: AppRow) => void
  onOpen: (row: AppRow) => void
  onClose: () => void
  chainName: (chainId: string) => string
  currentChainId: string
  hasSafe: boolean
  onCreateSafe: () => void
  onTryDemo?: (row: AppRow) => void
  onRemove?: (row: AppRow) => void
  onDeposit?: (item: Opportunity) => void
}) => (
  <Drawer open={row !== null} onClose={onClose} ariaLabel={row?.name} resizable expandable>
    {row && (
      <>
        <PreviewHeader
          row={row}
          list={list}
          pinned={isPinned(row)}
          onTogglePin={() => onTogglePin(row)}
          onNavigate={onNavigate}
          onRemove={onRemove && (() => onRemove(row))}
        />
        <DrawerBody>
          <PreviewBody row={row} chainName={chainName} currentChainId={currentChainId} onDeposit={onDeposit} />
        </DrawerBody>
        {hasSafe ? (
          <DrawerFooter hint={PREVIEW.openHint}>
            <DrawerActions
              primary={
                <Button
                  size="lg"
                  onClick={() => onOpen(row)}
                  disabled={!row.chainIds.includes(currentChainId)}
                  data-testid="preview-open-app"
                >
                  {COPY.openApp}
                  <ArrowUpRight />
                </Button>
              }
            />
          </DrawerFooter>
        ) : (
          <DrawerFooter hint={PREVIEW.noSafeHint}>
            <DrawerActions
              secondary={
                onTryDemo && (
                  <Button size="lg" variant="outline" onClick={() => onTryDemo(row)} data-testid="preview-try-demo">
                    {PREVIEW.tryDemo}
                  </Button>
                )
              }
              primary={
                <Button size="lg" onClick={onCreateSafe} data-testid="preview-create-safe">
                  {PREVIEW.createSafe}
                </Button>
              }
            />
          </DrawerFooter>
        )}
      </>
    )}
  </Drawer>
)
