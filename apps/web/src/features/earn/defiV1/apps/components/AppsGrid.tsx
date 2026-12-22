import type { MouseEvent } from 'react'
import { Trash2 } from 'lucide-react'
import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import SafeAppsListHeader from '@safe-global/views/components/safe-apps/SafeAppsListHeader'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import type { AppGroup, AppRow } from '../catalogue'
import { APPS_V1_COPY } from '../copy'
import { AppBadge, AppIcon, BatchLabel, InfoButton, NetworkLogos, PinButton } from './AppParts'

type TileActions = {
  onInfo: (row: AppRow) => void
  onOpen: (row: AppRow) => void
  onTogglePin: (row: AppRow) => void
  onRemoveCustom?: (app: SafeApp) => void
  chainName: (chainId: string) => string
}

const KeepAction = ({
  row,
  pinned,
  onTogglePin,
  onRemoveCustom,
}: Pick<TileActions, 'onTogglePin' | 'onRemoveCustom'> & { row: AppRow; pinned: boolean }) => {
  if (!row.custom || !row.app || !onRemoveCustom) {
    return <PinButton row={row} pinned={pinned} onToggle={() => onTogglePin(row)} />
  }
  const app = row.app
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={`Remove ${row.name}`}
      data-testid={`remove-${row.id}`}
      onClick={(event: MouseEvent) => {
        event.stopPropagation()
        onRemoveCustom(app)
      }}
    >
      <Trash2 />
    </Button>
  )
}

const AppTile = ({ row, pinned, ...actions }: TileActions & { row: AppRow; pinned: boolean }) => (
  <li data-testid={`app-tile-${row.id}`}>
    <Card radius="xl" size="none">
      <CardContent>
        <div className="group/row relative flex items-start gap-3 p-4">
          <button
            type="button"
            onClick={() => actions.onOpen(row)}
            aria-label={APPS_V1_COPY.open(row.name)}
            data-testid={`open-app-${row.id}`}
            className="absolute inset-0 cursor-pointer rounded-xl outline-none hover:bg-foreground/[0.03] focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          <AppIcon row={row} size={48} />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="flex min-w-0 flex-col">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate font-medium text-foreground">{row.name}</span>
                <AppBadge row={row} />
              </span>
              <span className="line-clamp-1 text-sm text-muted-foreground">{row.does}</span>
            </span>
            <span className="relative flex w-fit items-center gap-2">
              <NetworkLogos chainIds={row.chainIds} chainName={actions.chainName} />
              <BatchLabel row={row} />
            </span>
          </span>
          <span className="relative flex shrink-0 items-center gap-1">
            <KeepAction
              row={row}
              pinned={pinned}
              onTogglePin={actions.onTogglePin}
              onRemoveCustom={actions.onRemoveCustom}
            />
            <InfoButton row={row} onClick={() => actions.onInfo(row)} />
          </span>
        </div>
      </CardContent>
    </Card>
  </li>
)

export const AppsGrid = ({
  groups,
  isPinned,
  showHeaders = true,
  ...actions
}: TileActions & {
  groups: AppGroup[]
  isPinned: (row: AppRow) => boolean
  showHeaders?: boolean
}) => (
  <div className="flex flex-col gap-8" data-testid="apps-grid">
    {groups.map((group) => (
      <section key={group.key} aria-label={group.title} data-testid={`apps-section-${group.key}`}>
        {showHeaders && <SafeAppsListHeader title={group.title} amount={group.rows.length} />}
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {group.rows.map((row) => (
            <AppTile key={row.id} row={row} pinned={isPinned(row)} {...actions} />
          ))}
        </ul>
      </section>
    ))}
  </div>
)
