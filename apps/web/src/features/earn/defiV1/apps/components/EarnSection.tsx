import { ChevronRight } from 'lucide-react'
import SafeAppIconCard from '@safe-global/views/components/safe-apps/SafeAppIconCard'
import SafeAppsListHeader from '@safe-global/views/components/safe-apps/SafeAppsListHeader'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { cn } from '@safe-global/views/utils/cn'
import { formatApy } from '../../copy'
import type { Opportunity } from '../../types'
import { APPS_V1_COPY } from '../copy'
import { REVEAL_ON_HOVER } from './AppParts'

const COPY = APPS_V1_COPY.earn

type EarnActions = { onDeposit: (item: Opportunity) => void; iconFor: (item: Opportunity) => string | null | undefined }

const EarnCard = ({ item, onDeposit, iconFor }: EarnActions & { item: Opportunity }) => (
  <li data-testid={`earn-card-${item.id}`}>
    <Card radius="xl" size="none">
      <CardContent>
        <div className="group/row relative flex items-center gap-3 p-4">
          <button
            type="button"
            onClick={() => onDeposit(item)}
            aria-label={COPY.depositIn(item.name)}
            data-testid={`earn-deposit-${item.id}`}
            className="absolute inset-0 cursor-pointer rounded-xl outline-none hover:bg-foreground/[0.03] focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          <SafeAppIconCard src={iconFor(item) ?? item.logo} alt="" width={48} height={48} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium text-foreground">{item.name}</span>
              <Badge variant="brand" className={REVEAL_ON_HOVER}>
                {COPY.noSafeFee}
              </Badge>
            </span>
            <span className="line-clamp-1 text-sm text-muted-foreground">
              {COPY.summary(formatApy(item.apy), item.exitShort)}
            </span>
          </span>
          <span className={cn('relative flex shrink-0', REVEAL_ON_HOVER)}>
            <Button variant="outline" size="2xs" onClick={() => onDeposit(item)} tabIndex={-1}>
              {COPY.deposit}
            </Button>
          </span>
        </div>
      </CardContent>
    </Card>
  </li>
)

/** Safe's own Earn opportunities for protocols that are also listed as apps. */
export const EarnSection = ({
  items,
  total,
  onViewAll,
  ...actions
}: EarnActions & { items: Opportunity[]; total: number; onViewAll: () => void }) => (
  <section aria-label={COPY.title} data-testid="earn-section">
    <div className="flex items-center justify-between gap-3">
      <SafeAppsListHeader title={COPY.title} amount={total} />
      <Button variant="outline" size="sm" onClick={onViewAll} data-testid="earn-view-all">
        {COPY.viewAll}
        <ChevronRight />
      </Button>
    </div>
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {items.map((item) => (
        <EarnCard key={item.id} item={item} {...actions} />
      ))}
    </ul>
  </section>
)
