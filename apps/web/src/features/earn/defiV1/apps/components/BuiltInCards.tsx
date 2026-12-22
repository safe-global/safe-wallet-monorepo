import { Button } from '@safe-global/views/components/ui/button'
import { BUILT_INS, type AppRow } from '../catalogue'
import { APPS_V1_COPY } from '../copy'
import { AppIcon } from './AppParts'

export const BuiltInCards = ({ onOpen }: { onOpen: (row: AppRow) => void }) => (
  <div className="flex flex-wrap items-center gap-2" data-testid="built-in-cards">
    {BUILT_INS.map((row) => (
      <Button
        key={row.id}
        variant="outline"
        onClick={() => onOpen(row)}
        aria-label={row.builtIn && APPS_V1_COPY.builtIn.cta[row.builtIn]}
        data-testid={`app-card-${row.id}`}
      >
        <AppIcon row={row} size={20} />
        {row.name}
      </Button>
    ))}
  </div>
)
