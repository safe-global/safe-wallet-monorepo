import type { MetaTransactionData } from '@safe-global/types-kit'
import type { PolicyConfigurationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

export type PolicyConfiguration = PolicyConfigurationDto

/** `tokenAddress` is `ZERO_ADDRESS` for the native currency. */
export type AllowlistRule = { tokenAddress: string; recipients: string[] }

/** The configurations a `requestConfiguration(root)` asks the guard for, with their root. */
export type PolicyConfigurationRequest = { configurations: PolicyConfiguration[]; root: string }

/** `requests` is what CGW must store: empty for a first setup, which configures immediately. */
export type AllowlistSetup = PolicyConfigurationRequest & {
  txs: MetaTransactionData[]
  requests: PolicyConfigurationRequest[]
}

export type GuardSlot = 'transaction' | 'module'

export type ForeignGuard = { slot: GuardSlot; address: string }

export type PolicyGuardState =
  | { status: 'none' }
  | { status: 'known'; guardAddress: string }
  | { status: 'partial'; missingSlot: GuardSlot; guardAddress: string }
  | { status: 'unknown'; foreignGuards: ForeignGuard[] }
  | { status: 'unsupported' }

export type AllowlistIneligibilityReason = 'chain-not-enabled' | 'safe-not-deployed' | 'version-unsupported'

export type AllowlistEligibility = { eligible: true } | { eligible: false; reason: AllowlistIneligibilityReason }

export type PolicyGuardTarget = { chainId: string; safeAddress: string }

export type SetupCallDescription = {
  method: string
  target: 'guard' | 'safe'
  /** The address a Safe setter points at, e.g. `{ name: 'guard', value: '0x…' }`. */
  param?: { name: string; value: string }
}
