import type { ReactElement } from 'react'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import PolicyConfigurationsReview from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/PolicyConfigurationsReview'
import { mapRuleGroups } from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/ruleGroups'
import type { PolicyRule, PolicyRules as PolicyRulesProps } from '../../variants/types'
import { TokenLogo, type RenderParty } from '../RowValue/RowValue'
import { renderRows } from '../RowValue/rows'

/**
 * The rules of a policy guard call grouped by intent, with the drawer's own parties, token logos and rows. Nothing for
 * rules it can't show, which the drawer's alert covers.
 */
const PolicyRules = ({
  rules,
  renderParty,
}: {
  rules: PolicyRulesProps
  renderParty: RenderParty
}): ReactElement | null => {
  if (rules.state === 'loading') {
    return <Skeleton aria-label="Loading rules" className="h-24 w-full" />
  }
  if (rules.state === 'unavailable') {
    return null
  }
  const toRule = ({ contractData, ...rule }: PolicyRule) => ({
    ...rule,
    contractData: renderRows(contractData, renderParty),
  })
  return (
    <PolicyConfigurationsReview
      transfers={rules.transfers.map(({ logoUri, recipients, contractData, ...token }) => ({
        ...token,
        icon: <TokenLogo src={logoUri} />,
        recipients: recipients.map(({ change, ...party }) => ({
          address: party.address,
          change,
          identity: renderParty(party),
        })),
        contractData: renderRows(contractData, renderParty),
      }))}
      {...mapRuleGroups(rules, toRule)}
    />
  )
}

export default PolicyRules
