import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { ApyValue } from '../../components/ApyCell'
import { ExitCell, OpportunityMark } from '../../components/TreasuryTables'
import type { Opportunity } from '../../types'
import { APPS_V1_COPY } from '../copy'

const COPY = APPS_V1_COPY.earn

const EarnRow = ({ item, onDeposit }: { item: Opportunity; onDeposit: (item: Opportunity) => void }) => (
  <li className="flex items-center gap-3 px-4 py-3" data-testid={`earn-row-${item.id}`}>
    <OpportunityMark opportunity={item} />
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="truncate text-sm font-medium text-foreground">{item.name}</span>
      <span className="truncate text-xs text-muted-foreground">{item.chains.join(', ')}</span>
    </span>
    <span className="flex w-20 flex-col">
      <ApyValue opportunity={item} />
      <span className="text-xs text-muted-foreground">{COPY.netApy}</span>
    </span>
    <span className="hidden w-24 text-sm text-muted-foreground sm:flex">
      <ExitCell opportunity={item} />
    </span>
    <Button
      variant="outline"
      size="sm"
      onClick={() => onDeposit(item)}
      aria-label={COPY.depositIn(item.name)}
      data-testid={`earn-deposit-${item.id}`}
    >
      {COPY.deposit}
    </Button>
  </li>
)

/** Safe's own Earn opportunities for the protocols listed in this section. */
export const EarnShelf = ({
  items,
  onDeposit,
  onSeeAll,
}: {
  items: Opportunity[]
  onDeposit: (item: Opportunity) => void
  onSeeAll: () => void
}) => (
  <Card radius="xl" size="none" className="w-full" data-testid="earn-shelf">
    <CardContent>
      <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-1">
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-foreground">{COPY.title}</span>
          <span className="text-sm text-muted-foreground">{COPY.subtitle}</span>
        </span>
        <Button variant="ghost" size="sm" onClick={onSeeAll} data-testid="earn-see-all">
          {COPY.seeAll}
        </Button>
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {items.map((item) => (
          <EarnRow key={item.id} item={item} onDeposit={onDeposit} />
        ))}
      </ul>
    </CardContent>
  </Card>
)
