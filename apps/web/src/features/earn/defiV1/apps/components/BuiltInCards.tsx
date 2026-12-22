import { Button } from '@safe-global/views/components/ui/button'
import { BUILT_INS, type AppRow } from '../catalogue'
import { APPS_V1_COPY } from '../copy'

const ORDER = ['built-in-swap', 'built-in-bridge', 'built-in-treasury']
const PRIMARY = 'treasury'

export const BuiltInCards = ({ onOpen }: { onOpen: (row: AppRow) => void }) => (
  <div className="flex flex-wrap items-center gap-2" data-testid="built-in-cards">
    {ORDER.map((id) => BUILT_INS.find((row) => row.id === id))
      .filter((row): row is AppRow => Boolean(row))
      .map((row) => (
        <Button
          key={row.id}
          variant={row.builtIn === PRIMARY ? 'default' : 'outline'}
          onClick={() => onOpen(row)}
          aria-label={row.builtIn && APPS_V1_COPY.builtIn.cta[row.builtIn]}
          data-testid={`app-card-${row.id}`}
        >
          {row.name}
        </Button>
      ))}
  </div>
)
