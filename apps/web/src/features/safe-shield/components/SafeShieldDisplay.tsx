import { useMemo, type ReactElement } from 'react'
import compact from 'lodash/compact'
import SafeShieldLogoFull from '@/public/images/safe-shield/safe-shield-logo.svg'
import SafeShieldLogoFullDark from '@/public/images/safe-shield/safe-shield-logo-dark.svg'
import { useDarkMode } from '@/hooks/useDarkMode'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import {
  type ContractAnalysisResults,
  type RecipientAnalysisResults,
  type ThreatAnalysisResults,
  type DeadlockAnalysisResults,
  type SafeAnalysisResult,
} from '@safe-global/utils/features/safe-shield/types'
import { SafeShieldHeader } from './SafeShieldHeader'
import { SafeShieldContent } from './SafeShieldContent'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import type { SafeTransaction } from '@safe-global/types-kit'
import { getOverallStatus, getPrimaryResult } from '@safe-global/utils/features/safe-shield/utils'
import { useCheckSimulation } from '../hooks/useCheckSimulation'
import type { HypernativeAuthStatus } from '@/features/hypernative/public/hooks/useHypernativeOAuth'
import { useCurrentChain } from '@/hooks/useChains'
import { FEATURES, hasFeature } from '@safe-global/utils/utils/chains'
import { hasThreatCardResults } from '../utils/hasThreatCardResults'
import { keepCriticalThreats } from '../utils/keepCriticalThreats'
import { countChecks } from '../utils/countChecks'
import { isContractCall } from '../utils/isContractCall'
import { useIsSafenetChecksEnabled } from '@/features/safenet-checks/public/hooks/useIsSafenetChecksEnabled'
import { useSafenetShieldState } from '@/features/safenet-checks/public/hooks/useSafenetShieldState'

const shieldLogoOnHover = [
  'cursor-pointer',
  '[&_.shield-img]:transition-[fill] [&_.shield-lines]:transition-[fill] [&_.shield-text]:transition-[fill]',
  'hover:[&_.shield-bg]:fill-[var(--color-background-secondary)]',
  'hover:[&_.shield-img]:fill-[var(--color-static-text-brand)]',
  'hover:[&_.shield-lines]:fill-[var(--color-static-main)]',
  'hover:[&_.shield-text]:fill-[var(--color-text-primary)]',
].join(' ')

export const SafeShieldDisplay = ({
  recipient,
  contract,
  threat: fullThreat,
  deadlock,
  safeTx,
  isBlockedByPolicyGuard = false,
  policyRefusal = [undefined, undefined, false],
  hypernativeAuth,
  showHypernativeInfo = true,
  showHypernativeActiveStatus = true,
  safeAnalysis,
  onAddToTrustedList,
  hasProFeatures = true,
  isSafePro = true,
  isOffchainMessage = false,
}: {
  recipient: AsyncResult<RecipientAnalysisResults>
  contract: AsyncResult<ContractAnalysisResults>
  threat: AsyncResult<ThreatAnalysisResults>
  deadlock: AsyncResult<DeadlockAnalysisResults>
  safeTx?: SafeTransaction
  /** The transaction will revert, so only the critical findings of its threat analysis are shown. */
  isBlockedByPolicyGuard?: boolean
  /** The policy guard's refusal when the recipient analysis does not show it. */
  policyRefusal?: AsyncResult<RecipientAnalysisResults>
  hypernativeAuth?: HypernativeAuthStatus
  showHypernativeInfo?: boolean
  showHypernativeActiveStatus?: boolean
  safeAnalysis?: SafeAnalysisResult | null
  onAddToTrustedList?: () => void
  hasProFeatures?: boolean
  /** While SAFE_PRO is off the widget keeps its pre-Pro layout: no PRO block, simulation run by hand. */
  isSafePro?: boolean
  isOffchainMessage?: boolean
}): ReactElement => {
  const [recipientResults, recipientError, isRecipientLoading] = recipient || []
  const [refusalResults, , isRefusalLoading] = policyRefusal
  const [contractResults] = contract || []
  const threat = useMemo(
    () => (isBlockedByPolicyGuard ? keepCriticalThreats(fullThreat) : fullThreat),
    [isBlockedByPolicyGuard, fullThreat],
  )
  const [threatResults] = threat || []
  const [deadlockResults] = deadlock || []
  const { hasSimulationError, isSimulationSuccess } = useCheckSimulation(safeTx)
  const isDarkMode = useDarkMode()
  const chain = useCurrentChain()
  const hasSimulation = Boolean(chain && hasFeature(chain, FEATURES.TX_SIMULATION))

  const hnLoginRequired = useMemo(
    () => hypernativeAuth !== undefined && (!hypernativeAuth.isAuthenticated || hypernativeAuth.isTokenExpired),
    [hypernativeAuth],
  )

  const overallStatus = useMemo(
    () =>
      getOverallStatus(
        { ...recipientResults, ...refusalResults },
        contractResults,
        threatResults,
        hasSimulationError,
        hnLoginRequired,
        deadlockResults,
      ),
    [
      recipientResults,
      refusalResults,
      contractResults,
      threatResults,
      hasSimulationError,
      hnLoginRequired,
      deadlockResults,
    ],
  )

  const safenet = useSafenetShieldState({
    enabled: useIsSafenetChecksEnabled() && !isOffchainMessage,
    isSafePro,
    hasProFeatures,
  })

  const headerStatus = getPrimaryResult(compact([overallStatus, safenet.risk])) ?? undefined

  const checks = useMemo(
    () =>
      countChecks({
        threat: threatResults,
        recipient: recipientResults,
        contract: contractResults,
        deadlock: deadlockResults,
        hasProFeatures,
        hasSimulation,
        isSimulationSuccess,
        isContractCall: isContractCall(safeTx),
        isOffchainMessage,
        safenet: safenet.check,
      }),
    [
      threatResults,
      recipientResults,
      contractResults,
      deadlockResults,
      hasProFeatures,
      hasSimulation,
      isSimulationSuccess,
      safeTx,
      isOffchainMessage,
      safenet.check,
    ],
  )

  const SafeShieldLogo = isDarkMode ? SafeShieldLogoFullDark : SafeShieldLogoFull

  return (
    <div className="flex flex-col gap-2" data-testid="safe-shield-widget">
      {/* Radius pairs with the inner header/list: 16px outer − 4px inset (px-1) = 12px inner, so the
          two curves stay concentric instead of the inner corner cutting inside the outer one. */}
      <div className="overflow-hidden rounded-lg bg-card">
        <SafeShieldHeader
          recipient={[recipientResults, recipientError, isRecipientLoading || isRefusalLoading]}
          contract={contract}
          threat={threat}
          deadlock={deadlock}
          overallStatus={headerStatus}
          checks={checks}
        />

        <SafeShieldContent
          threat={threat}
          recipient={recipient}
          policyRefusal={policyRefusal}
          contract={contract}
          deadlock={deadlock}
          safeTx={safeTx}
          isThreatAnalysisShown={!isBlockedByPolicyGuard || hasThreatCardResults(threatResults)}
          overallStatus={overallStatus}
          hypernativeAuth={hypernativeAuth}
          showHypernativeInfo={showHypernativeInfo}
          showHypernativeActiveStatus={showHypernativeActiveStatus}
          safeAnalysis={safeAnalysis}
          onAddToTrustedList={onAddToTrustedList}
          hasProFeatures={hasProFeatures}
          isSafePro={isSafePro}
          isOffchainMessage={isOffchainMessage}
        />
      </div>

      <div className="flex flex-row items-center self-end">
        <ExternalLink href={HelpCenterArticle.SAFE_SHIELD} noIcon>
          <SafeShieldLogo data-testid="safe-shield-logo" width={78} height={18} className={shieldLogoOnHover} />
        </ExternalLink>
      </div>
    </div>
  )
}
