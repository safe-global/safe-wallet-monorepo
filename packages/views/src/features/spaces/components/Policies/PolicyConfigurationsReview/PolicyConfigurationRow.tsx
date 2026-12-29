import type { ReactElement } from 'react'
import { Card } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import ChangeMarker from './ChangeMarker'
import ContractData from './ContractData'
import type { ReviewConfiguration } from './types'

/** One configuration that is not a token transfer, in the words of what it lets through or blocks. */
const PolicyConfigurationRow = ({
  title,
  description,
  change,
  contractData,
}: Omit<ReviewConfiguration, 'id'>): ReactElement => (
  <Card variant="muted" size="none" radius="lg" data-testid="allowlist-rule">
    <div className="flex flex-col gap-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <Typography as="span" variant="paragraph-small-medium">
            {title}
          </Typography>
          {description && (
            <Typography as="span" variant="paragraph-mini" color="muted">
              {description}
            </Typography>
          )}
        </div>
        <ChangeMarker change={change} />
      </div>
      <ContractData>{contractData}</ContractData>
    </div>
  </Card>
)

export default PolicyConfigurationRow
