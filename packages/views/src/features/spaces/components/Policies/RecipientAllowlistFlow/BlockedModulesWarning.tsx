import type { ReactElement, ReactNode } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  BLOCKED_MODULES_DESCRIPTION,
  BLOCKED_MODULES_TITLE,
  BLOCKED_RECOVERY_DETAIL,
  BLOCKED_RECOVERY_LABEL,
  BLOCKED_SPENDING_LIMITS_LABEL,
  getBlockedSpendingLimitsDetail,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

export type BlockedModulesWarningProps = {
  hasRecovery: boolean
  /** The tokens of the spending limits that the allowlist blocks */
  spendingLimitSymbols: string[]
  /** The app's identity rows for all other blocked modules */
  otherModules: ReactNode
}

const NamedModule = ({ name, detail }: { name: string; detail: string }): ReactElement => (
  <span className="flex flex-col">
    <span className="font-medium text-foreground">{name}</span>
    <span>{detail}</span>
  </span>
)

const BlockedModulesWarning = ({
  hasRecovery,
  spendingLimitSymbols,
  otherModules,
}: BlockedModulesWarningProps): ReactElement => (
  <StatusAlert
    tone="warning"
    title={BLOCKED_MODULES_TITLE}
    description={
      <span className="flex flex-col gap-2">
        <span>{BLOCKED_MODULES_DESCRIPTION}</span>
        {hasRecovery && <NamedModule name={BLOCKED_RECOVERY_LABEL} detail={BLOCKED_RECOVERY_DETAIL} />}
        {spendingLimitSymbols.length > 0 && (
          <NamedModule
            name={BLOCKED_SPENDING_LIMITS_LABEL}
            detail={getBlockedSpendingLimitsDetail(spendingLimitSymbols)}
          />
        )}
        {otherModules}
      </span>
    }
    data-testid="blocked-modules-warning"
  />
)

export default BlockedModulesWarning
