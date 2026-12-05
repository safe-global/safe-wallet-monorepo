import type { SyntheticEvent } from 'react'
import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import SafeAppsListHeader from '@safe-global/views/components/safe-apps/SafeAppsListHeader'
import SafeAppCard from '@/components/safe-apps/SafeAppCard'
import css from '@/components/safe-apps/SafeAppList/styles.module.css'
import type { AppGroup, AppRow } from '../catalogue'

export const AppsGrid = ({
  groups,
  isPinned,
  onTogglePin,
  onClickApp,
  onPreview,
  onRemoveCustom,
}: {
  groups: AppGroup[]
  isPinned: (row: AppRow) => boolean
  onTogglePin: (row: AppRow) => void
  onClickApp: (event: SyntheticEvent, app: SafeApp) => void
  onPreview: (app: SafeApp) => void
  onRemoveCustom?: (app: SafeApp) => void
}) => (
  <div className="flex flex-col gap-6" data-testid="apps-grid">
    {groups.map((group) => (
      <section key={group.key}>
        <SafeAppsListHeader title={group.title} amount={group.rows.length} />
        <ul className={css.safeAppsContainer}>
          {group.rows.map(
            (row) =>
              row.app && (
                <li key={row.id}>
                  <SafeAppCard
                    safeApp={row.app}
                    isBookmarked={isPinned(row)}
                    onBookmarkSafeApp={row.custom ? undefined : () => onTogglePin(row)}
                    removeCustomApp={row.custom ? onRemoveCustom : undefined}
                    onClickSafeApp={(event) => row.app && onClickApp(event, row.app)}
                    openPreviewDrawer={onPreview}
                  />
                </li>
              ),
          )}
        </ul>
      </section>
    ))}
  </div>
)
