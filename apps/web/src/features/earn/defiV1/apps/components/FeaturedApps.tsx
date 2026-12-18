import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import type { AppRow, Featured } from '../catalogue'
import { APPS_V1_COPY } from '../copy'
import { AppIcon } from './AppParts'

const COPY = APPS_V1_COPY.featured

export const FeaturedApps = ({ items, onSelect }: { items: Featured[]; onSelect: (row: AppRow) => void }) => {
  if (items.length === 0) {
    return null
  }
  return (
    <section className="flex flex-col gap-3" data-testid="featured-apps">
      <Typography variant="h4">{COPY.title}</Typography>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {items.map(({ row, source }) => (
          <li key={row.id}>
            <Card radius="xl" size="none" variant="muted">
              <CardContent>
                <button
                  type="button"
                  onClick={() => onSelect(row)}
                  className="flex w-full cursor-pointer items-center gap-4 rounded-xl p-5 text-left outline-none transition-colors hover:bg-foreground/[0.03] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                  data-testid={`featured-${row.id}`}
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      {COPY.eyebrow[source]}
                    </span>
                    <span className="text-lg font-semibold text-foreground">{row.name}</span>
                    <span className="line-clamp-2 text-sm text-muted-foreground">{row.does}</span>
                  </span>
                  <AppIcon row={row} size={64} />
                </button>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
