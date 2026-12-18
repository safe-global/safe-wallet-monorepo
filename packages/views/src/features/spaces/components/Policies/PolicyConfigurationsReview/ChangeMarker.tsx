import type { ReactElement } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { CHANGE_BADGE } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/Summary/constants'
import type { ConfigurationChange } from './types'

const CHANGE_ICON = { added: Plus, removed: Minus }

/** A plus for what a change adds and a minus for what it removes; what stays carries no marker. */
const ChangeMarker = ({ change }: { change?: ConfigurationChange }): ReactElement | null => {
  if (!change) {
    return null
  }
  const Icon = CHANGE_ICON[change]

  return (
    <Badge variant={CHANGE_BADGE[change].variant} className="shrink-0" data-testid={`change-marker-${change}`}>
      <Icon aria-hidden />
      {CHANGE_BADGE[change].label}
    </Badge>
  )
}

export default ChangeMarker
