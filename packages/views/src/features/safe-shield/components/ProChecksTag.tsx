import type { ReactElement } from 'react'
import ProTag from '@safe-global/views/components/common/ProTag'

/** The PRO tag over Safe Shield's locked checks, whose card offers the free trial */
export const ProChecksTag = ({
  upgradeHref,
  onUpgradeClick,
}: {
  upgradeHref: string
  onUpgradeClick?: () => void
}): ReactElement => (
  <ProTag title="Catch risky transactions with extra checks" href={upgradeHref} onUpgradeClick={onUpgradeClick} />
)
