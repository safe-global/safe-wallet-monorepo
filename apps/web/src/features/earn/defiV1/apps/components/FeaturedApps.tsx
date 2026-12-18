import SafeAppsListHeader from '@safe-global/views/components/safe-apps/SafeAppsListHeader'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import type { AppRow, Featured } from '../catalogue'
import { APPS_V1_COPY } from '../copy'
import { AppIcon } from './AppParts'

const COPY = APPS_V1_COPY.featured

export const FeaturedApps = ({ items, onSelect }: { items: Featured[]; onSelect: (row: AppRow) => void }) => {
  if (items.length === 0) {
    return null
  }
  return (
    <section data-testid="featured-apps">
      <SafeAppsListHeader title={COPY.title} amount={items.length} />
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {items.map(({ row, source }) => (
          <li key={row.id}>
            <Card radius="xl" size="none">
              <CardContent>
                <button
                  type="button"
                  onClick={() => onSelect(row)}
                  className="flex w-full cursor-pointer flex-col gap-3 rounded-xl p-5 text-left outline-none transition-colors hover:bg-foreground/[0.03] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                  data-testid={`featured-${row.id}`}
                >
                  <span className="flex items-start justify-between gap-3">
                    <AppIcon row={row} size={56} />
                    <Badge variant={source === 'safe' ? 'brand' : 'subtle'}>{COPY.eyebrow[source]}</Badge>
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-semibold text-foreground">{row.name}</span>
                    <span className="line-clamp-2 min-h-10 text-sm text-muted-foreground">{row.does}</span>
                  </span>
                </button>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
