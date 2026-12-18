import { Button } from '@safe-global/views/components/ui/button'

const FilterSwitchHint = ({
  title,
  actionLabel,
  onAction,
}: {
  title: string
  actionLabel: string
  onAction: () => void
}) => (
  <div className="flex flex-col items-center gap-3 py-8 text-center">
    <p className="text-muted-foreground">{title}</p>
    <Button onClick={onAction}>{actionLabel}</Button>
  </div>
)

export default FilterSwitchHint
