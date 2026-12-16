import { ChevronRight } from 'lucide-react'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { BUILT_INS, type AppRow } from '../catalogue'
import { APPS_V1_COPY } from '../copy'
import { AppIcon } from './AppParts'

export const BuiltInCards = ({ onOpen }: { onOpen: (row: AppRow) => void }) => (
  <ul className="grid grid-cols-1 gap-3 md:grid-cols-3" data-testid="built-in-cards">
    {BUILT_INS.map((row) => (
      <li key={row.id}>
        <Card radius="xl" size="none" variant="brand">
          <CardContent>
            <button
              type="button"
              onClick={() => onOpen(row)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-4 text-left outline-none transition-colors hover:bg-foreground/[0.03] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
              aria-label={row.builtIn && APPS_V1_COPY.builtIn.cta[row.builtIn]}
              data-testid={`app-card-${row.id}`}
            >
              <AppIcon row={row} size={40} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold text-foreground">{row.name}</span>
                <span className="text-sm text-muted-foreground">{row.does}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </CardContent>
        </Card>
      </li>
    ))}
  </ul>
)
