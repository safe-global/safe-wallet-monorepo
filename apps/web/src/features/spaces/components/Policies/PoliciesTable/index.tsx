import { ChevronRight } from 'lucide-react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'
import EthHashInfo from '@/components/common/EthHashInfo'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import useChains from '@/hooks/useChains'
import ChainIndicator from '@/components/common/ChainIndicator'
import PaginatedDataTable, { type DataTableColumn } from '@safe-global/views/components/common/PaginatedDataTable'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import PolicyRule from '@safe-global/views/features/spaces/components/Policies/PoliciesTable/components/PolicyRule'
import PolicyTokens from './components/PolicyTokens'
import AllowlistRuleCell from './components/AllowlistRuleCell'
import AllowlistStatusCell from './components/AllowlistStatusCell'
import PolicyStatusCell from '@safe-global/views/features/spaces/components/Policies/PoliciesTable/components/PolicyStatusCell'
import { getPolicyLabel } from '@safe-global/views/features/spaces/components/Policies/utils/policyLabel'
import { getPendingStatusDetail } from '../utils/policyStatusDetail'
import { resolveAllowlistChange } from '../utils/allowlistStatus'
import { ALLOWLIST_CHANGE_LABEL } from '@safe-global/views/features/spaces/components/Policies/allowlistStatus'
import { AppRoutes } from '@/config/routes'
import { buildSafeHref } from '../../../utils/safeHref'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import {
  getPolicyStatus,
  isAllowlistPolicy,
  isProposerPolicy,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'

export type PoliciesTableProps = {
  policies: Policy[]
  /** Shown in the row because spenders are otherwise only in the detail panel. */
  matchedSpenderNames?: Map<string, string>
  onSelect?: (policy: Policy) => void
}

const getAllowlistRowChange = (policy: Policy) =>
  isAllowlistPolicy(policy) ? resolveAllowlistChange(policy) : undefined

/** Every row needs its own name: a screen reader lists them side by side, as the rows of an allowlist and its change. */
const getOpenPolicyLabel = (policy: Policy): string => {
  const change = getAllowlistRowChange(policy)
  const name = change
    ? `${getPolicyLabel(policy)} ${ALLOWLIST_CHANGE_LABEL[change].toLowerCase()}`
    : getPolicyLabel(policy)

  return `Open ${name} for ${shortenAddress(policy.safe.address)}`
}

/**
 * One row per Safe, chain and policy. A spending-limit policy holds every spender for its Safe, so
 * a Safe with five spenders is a single row and the spenders are listed in the detail panel. An allowlist that an
 * edit or a removal changes has a second row, for the change.
 *
 * Revoked policies are not in the CGW response, so nothing here has to filter them out.
 */
const PoliciesTable = ({ policies, matchedSpenderNames, onSelect }: PoliciesTableProps) => {
  const resolveSafeName = useSafeNameResolver()
  const { configs } = useChains()
  const spaceId = useUrlSpaceId()
  const getShortName = (chainId: string) => configs.find((chain) => chain.chainId === chainId)?.shortName

  const columns: DataTableColumn<Policy>[] = [
    {
      id: 'rule',
      header: 'RULE',
      width: 'fit',
      sticky: true,
      // Fits an allowlist's name beside "Guard removal", the longest change tag
      minWidth: 280,
      cellTestId: 'policy-cell-rule',
      cell: (policy) =>
        isAllowlistPolicy(policy) ? <AllowlistRuleCell policy={policy} /> : <PolicyRule policy={policy} />,
    },
    {
      id: 'appliesTo',
      header: 'SAFE ACCOUNT',
      minWidth: 200,
      cellTestId: 'policy-cell-applies-to',
      cell: (policy) => (
        <EthHashInfo
          address={policy.safe.address}
          chainId={policy.safe.chainId}
          name={resolveSafeName(policy.safe.address, policy.safe.chainId) || undefined}
          shortAddress
          showPrefix={false}
          highlight4bytes
          showCopyButton
          showAddressTooltip
          boldLabel
          avatarSize={24}
          href={buildSafeHref(
            AppRoutes.settings.setup,
            getShortName(policy.safe.chainId),
            policy.safe.address,
            spaceId,
          )}
        />
      ),
    },
    {
      id: 'proposerTokens',
      header: 'PROPOSER / TOKENS',
      minWidth: 200,
      cellTestId: 'policy-cell-proposer-tokens',
      cell: (policy) => {
        if (!isProposerPolicy(policy)) {
          const matchedSpender = matchedSpenderNames?.get(policy.id)

          return (
            <div className="flex min-w-0 flex-col gap-1">
              <PolicyTokens policy={policy} isRemoved={getAllowlistRowChange(policy) === 'removal'} />
              {matchedSpender && (
                <Typography
                  variant="paragraph-small"
                  className="truncate text-muted-foreground"
                  data-testid="policy-matched-spender"
                >
                  Spender: {matchedSpender}
                </Typography>
              )}
            </div>
          )
        }

        const [proposer] = policy.data.proposers
        if (!proposer) return null

        return (
          <EthHashInfo
            address={proposer.proposer}
            chainId={policy.safe.chainId}
            shortAddress
            showPrefix={false}
            highlight4bytes
            showCopyButton
            showAddressTooltip
            boldLabel
            avatarSize={24}
          />
        )
      },
    },
    {
      id: 'network',
      header: 'NETWORK',
      width: 'fit',
      minWidth: 80,
      align: 'center',
      priority: 'secondary',
      cellTestId: 'policy-cell-network',
      cell: (policy) => (
        <div className="flex justify-center">
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex" />}>
              <ChainIndicator chainId={policy.safe.chainId} onlyLogo showUnknown imageSize={24} />
            </TooltipTrigger>
            <TooltipContent className="bg-popover text-popover-foreground ring-foreground/10 shadow-md ring-1 [&>[data-side]]:hidden">
              <span data-testid="policy-network-tooltip">
                <ChainIndicator chainId={policy.safe.chainId} showUnknown />
              </span>
            </TooltipContent>
          </Tooltip>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'STATUS',
      width: 'fit',
      // Fits "Apply ready to execute", the longest status, clear of the open button
      minWidth: 184,
      cellTestId: 'policy-cell-status',
      cell: (policy) =>
        isAllowlistPolicy(policy) ? (
          <AllowlistStatusCell policy={policy} />
        ) : (
          <PolicyStatusCell chip={{ status: getPolicyStatus(policy) }} detail={getPendingStatusDetail(policy)} />
        ),
    },
    {
      id: 'open',
      header: '',
      align: 'end',
      width: 'fit',
      minWidth: 64,
      cell: (policy) =>
        onSelect ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={getOpenPolicyLabel(policy)}
            onClick={() => onSelect(policy)}
            data-testid="policy-open-button"
          >
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </Button>
        ) : (
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        ),
    },
  ]

  return (
    <PaginatedDataTable columns={columns} rows={policies} getRowKey={(policy) => policy.id} onRowClick={onSelect} />
  )
}

export default PoliciesTable
