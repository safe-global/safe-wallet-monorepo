import type { ReactElement } from 'react'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import PolicyConfigurationsReview from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/PolicyConfigurationsReview'
import { mapConfigurationGroups } from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/configurationGroups'
import type { PolicyConfigurationItem, PolicyConfigurations as PolicyConfigurationsProps } from '../../variants/types'
import { TokenLogo, type RenderParty } from '../RowValue/RowValue'
import { renderRows } from '../RowValue/rows'

/**
 * The configurations of a policy guard call grouped by intent, with the drawer's own parties, token logos and rows. Nothing for
 * configurations it can't show, which the drawer's alert covers.
 */
const PolicyConfigurations = ({
  configurations,
  renderParty,
}: {
  configurations: PolicyConfigurationsProps
  renderParty: RenderParty
}): ReactElement | null => {
  if (configurations.state === 'loading') {
    return <Skeleton aria-label="Loading rules" className="h-24 w-full" />
  }
  if (configurations.state === 'unavailable') {
    return null
  }
  const toConfiguration = ({ contractData, ...display }: PolicyConfigurationItem) => ({
    ...display,
    contractData: renderRows(contractData, renderParty),
  })
  return (
    <PolicyConfigurationsReview
      transfers={configurations.transfers.map(({ logoUri, recipients, contractData, ...token }) => ({
        ...token,
        icon: <TokenLogo src={logoUri} />,
        recipients: recipients.map(({ change, ...party }) => ({
          address: party.address,
          change,
          identity: renderParty(party),
        })),
        contractData: renderRows(contractData, renderParty),
      }))}
      {...mapConfigurationGroups(configurations, toConfiguration)}
    />
  )
}

export default PolicyConfigurations
