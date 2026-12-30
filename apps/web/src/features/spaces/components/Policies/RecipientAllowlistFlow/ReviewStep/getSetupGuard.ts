import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { FALLBACK_SELECTOR } from '@/features/policy-guard/public/services/fallbackAccess'
import { SET_GUARD_SELECTOR, SET_MODULE_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'
import { isOfficialMultiSendCallOnly } from '@/features/policy-guard/public/services/officialMultiSend'
import { isSameAccess, type PolicyAccess } from '@/features/policy-guard/public/services/policyAccess'
import {
  describeSetupCall,
  getCallConfigurations,
  getInstalledGuard,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { getRuleKind, type RuleKind } from './ruleKind'

const SETUP_RULE_KINDS: RuleKind[] = ['erc20', 'erc20Revoke', 'native', 'reject', 'deny', 'removal']

const isSetupRule = (chainId: string, safeAddress: string, configuration: PolicyConfiguration): boolean => {
  const kind = getRuleKind(chainId, configuration, safeAddress)
  return kind === 'multiSend'
    ? isOfficialMultiSendCallOnly(chainId, configuration.target)
    : SETUP_RULE_KINDS.includes(kind)
}

const isSetupCall = (call: MetaTransactionData): boolean => {
  const setup = describeSetupCall(call)
  return setup?.target === 'safe' || setup?.method === 'configureImmediately'
}

const getRequiredAccesses = (safeAddress: string): PolicyAccess[] => [
  { target: safeAddress, selector: SET_GUARD_SELECTOR, operation: OperationType.Call },
  { target: safeAddress, selector: SET_MODULE_GUARD_SELECTOR, operation: OperationType.Call },
  { target: ZERO_ADDRESS, selector: FALLBACK_SELECTOR, operation: OperationType.Call },
  { target: ZERO_ADDRESS, selector: FALLBACK_SELECTOR, operation: OperationType.DelegateCall },
]

/** The guard that a first setup installs; undefined unless its rules are those of a setup that the app builds. */
export const getSetupGuard = (
  chainId: string,
  safeAddress: string,
  calls: MetaTransactionData[],
): string | undefined => {
  const guard = getInstalledGuard(chainId, safeAddress, calls)
  const configurations = calls
    .filter(({ to }) => sameAddress(to, guard))
    .flatMap((call) => getCallConfigurations(call) ?? [])
  const isAppSetup =
    calls.every(isSetupCall) &&
    configurations.every((configuration) => isSetupRule(chainId, safeAddress, configuration)) &&
    getRequiredAccesses(safeAddress).every((access) =>
      configurations.some((configuration) => isSameAccess(configuration, access)),
    )

  return isAppSetup ? guard : undefined
}
