import { Badge } from '@safe-global/views/components/ui/badge'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import type { AppRow, Featured } from '../catalogue'
import { APPS_V1_COPY } from '../copy'
import { AppIcon, InfoButton, REVEAL_ON_HOVER } from './AppParts'

const COPY = APPS_V1_COPY.featured

export const FeaturedApps = ({
  items,
  onOpen,
  onInfo,
}: {
  items: Featured[]
  onOpen: (row: AppRow) => void
  onInfo: (row: AppRow) => void
}) => {
  if (items.length === 0) {
    return null
  }
  return (
    <section data-testid="featured-apps" aria-label={COPY.title}>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {items.map(({ row, source }) => (
          <li key={row.id}>
            <Card radius="xl" size="none">
              <CardContent>
                <div className="group/row relative flex flex-col gap-3 p-5">
                  <button
                    type="button"
                    onClick={() => onOpen(row)}
                    aria-label={APPS_V1_COPY.open(row.name)}
                    data-testid={`featured-${row.id}`}
                    className="absolute inset-0 cursor-pointer rounded-xl outline-none transition-colors hover:bg-foreground/[0.03] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                  />
                  <span className="flex items-start justify-between gap-3">
                    <AppIcon row={row} size={56} />
                    <span className={`relative flex ${REVEAL_ON_HOVER}`}>
                      <InfoButton row={row} onClick={() => onInfo(row)} />
                    </span>
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-semibold text-foreground">{row.name}</span>
                      <Badge variant={source === 'safe' ? 'brand' : 'subtle'}>{COPY.eyebrow[source]}</Badge>
                    </span>
                    <span className="line-clamp-2 min-h-10 text-sm text-muted-foreground">{row.does}</span>
                  </span>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
