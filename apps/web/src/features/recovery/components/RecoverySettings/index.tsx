import Track from '@/components/common/Track'
import { RECOVERY_EVENTS } from '@/services/analytics/events/recovery'
import { type ReactElement, useContext, useMemo } from 'react'

import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { DelayModifierRow } from './DelayModifierRow'
import useRecovery from '../../public/hooks/useRecovery'
import { useModuleGuard } from '@/features/policy-guard/public/hooks/useModuleGuard'
import { hasPolicyGuardOnChain } from '@/features/policy-guard/public/services/policyEngineDeployments'
import useChainId from '@/hooks/useChainId'
import { isPolicyGuardOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import EthHashInfo from '@/components/common/EthHashInfo'
import EnhancedTable from '@safe-global/views/components/common/EnhancedTable'
import InfoIcon from '@safe-global/views/assets/images/notifications/info.svg'
import CheckWallet from '@/components/common/CheckWallet'
import { getDetailedPeriod } from '@safe-global/utils/utils/date'
import { TOOLTIP_TITLES } from '@safe-global/views/components/tx-flow/common/constants'

import tableCss from '@safe-global/views/components/common/EnhancedTable/styles.module.css'
import { HelpCenterArticle, HelperCenterArticleTitles } from '@safe-global/utils/config/constants'
import { TxModalContext } from '@/components/tx-flow'
import UpsertRecoveryFlow from '@/components/tx-flow/flows/UpsertRecovery'
import RecoverySettingsDescription, {
  type RecoveryStatus,
} from '@safe-global/views/features/recovery/components/RecoverySettings/RecoverySettingsDescription'
import SettingsCard from '@safe-global/views/components/settings/SettingsCard'

enum HeadCells {
  Recoverer = 'recoverer',
  Delay = 'delay',
  Expiry = 'expiry',
  Actions = 'actions',
}

const headCells = [
  { id: HeadCells.Recoverer, label: 'Recoverer' },
  {
    id: HeadCells.Delay,
    label: (
      <>
        Review window{' '}
        <Tooltip>
          <TooltipTrigger render={<span />}>
            <InfoIcon className="ml-1 inline size-4 fill-current align-middle text-[var(--color-border-main)]" />
          </TooltipTrigger>
          <TooltipContent>{TOOLTIP_TITLES.REVIEW_WINDOW}</TooltipContent>
        </Tooltip>
      </>
    ),
  },
  {
    id: HeadCells.Expiry,
    label: (
      <>
        Proposal expiry{' '}
        <Tooltip>
          <TooltipTrigger render={<span />}>
            <InfoIcon className="ml-1 inline size-4 fill-current align-middle text-[var(--color-border-main)]" />
          </TooltipTrigger>
          <TooltipContent>{TOOLTIP_TITLES.PROPOSAL_EXPIRY}</TooltipContent>
        </Tooltip>
      </>
    ),
  },
  { id: HeadCells.Actions, label: '', sticky: true },
]

const getRecoveryStatus = (
  isRecoveryEnabled: boolean,
  chainId: string,
  { moduleGuard, isLoading, error }: ReturnType<typeof useModuleGuard>,
): RecoveryStatus => {
  if (!isRecoveryEnabled) {
    return 'off'
  }
  if (!hasPolicyGuardOnChain(chainId)) {
    return 'on'
  }
  if (isLoading) {
    return 'loading'
  }
  if (error) {
    return 'error'
  }
  return isPolicyGuardOnChain(chainId, moduleGuard) ? 'blockedByAllowlist' : 'on'
}

function RecoverySettings(): ReactElement {
  const [recovery] = useRecovery()
  const chainId = useChainId()
  const moduleGuardRead = useModuleGuard()

  const isRecoveryEnabled = recovery !== undefined && recovery.length > 0
  const status = getRecoveryStatus(isRecoveryEnabled, chainId, moduleGuardRead)

  const rows = useMemo(() => {
    return recovery?.flatMap((delayModifier) => {
      const { recoverers, delay, expiry } = delayModifier

      return recoverers.map((recoverer) => {
        const delaySeconds = Number(delay)
        const expirySeconds = Number(expiry)

        return {
          cells: {
            [HeadCells.Recoverer]: {
              rawValue: recoverer,
              content: <EthHashInfo address={recoverer} showCopyButton hasExplorer />,
            },
            [HeadCells.Delay]: {
              rawValue: delaySeconds,
              content: <Typography>{delaySeconds === 0 ? 'none' : getDetailedPeriod(delaySeconds)}</Typography>,
            },
            [HeadCells.Expiry]: {
              rawValue: expirySeconds,
              content: <Typography>{expirySeconds === 0 ? 'never' : getDetailedPeriod(expirySeconds)}</Typography>,
            },
            [HeadCells.Actions]: {
              rawValue: '',
              content: (
                <div className={tableCss.actions}>
                  <DelayModifierRow delayModifier={delayModifier} />
                </div>
              ),
            },
          },
        }
      })
    })
  }, [recovery])

  return (
    <SettingsCard title="Account recovery" titleClassName="mb-2">
      <RecoverySettingsDescription
        status={status}
        onRetry={moduleGuardRead.refetch}
        learnMoreLink={
          <Track {...RECOVERY_EVENTS.LEARN_MORE} label="settings">
            <ExternalLink
              className="font-bold hover:text-muted-foreground"
              href={HelpCenterArticle.RECOVERY}
              title={HelperCenterArticleTitles.RECOVERY}
            >
              Learn more
            </ExternalLink>
          </Track>
        }
      />

      {!isRecoveryEnabled ? (
        <SetupRecoveryButton eventLabel="settings" />
      ) : rows ? (
        <EnhancedTable rows={rows} headCells={headCells} />
      ) : null}
    </SettingsCard>
  )
}

const SetupRecoveryButton = ({ eventLabel }: { eventLabel: string }) => {
  const { setTxFlow } = useContext(TxModalContext)
  return (
    <>
      <CheckWallet>
        {(isOk) => (
          <Track {...RECOVERY_EVENTS.SETUP_RECOVERY} label={eventLabel}>
            <Button
              data-testid="setup-recovery-btn"
              variant="default"
              disabled={!isOk}
              onClick={() => setTxFlow(<UpsertRecoveryFlow />)}
              className="mt-4"
            >
              Set up recovery
            </Button>
          </Track>
        )}
      </CheckWallet>
    </>
  )
}

export default RecoverySettings
