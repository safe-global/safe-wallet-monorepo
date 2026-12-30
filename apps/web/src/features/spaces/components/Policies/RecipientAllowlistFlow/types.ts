import uniqueId from 'lodash/uniqueId'
import type { AllowlistEntry } from '@safe-global/views/features/spaces/components/Policies/types'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import type { WithConfigurationRequests } from '../hooks/useContinueWithRequests'
import type { BlockedModules } from './utils/blockedModules'

/** A token as its chip and the review show it, so one no token list names keeps its symbol and logo. */
export type AllowlistToken = { address: string; symbol: string; logoUri?: string }

export type AllowlistFormRecipient = {
  address: string
  name?: string
  fromAddressBook?: boolean
}

/** One card of the form: a token and the recipients it can be sent to. */
export type AllowlistTokenEntry = {
  /** Keys the card, which has no token until one is picked. */
  id: string
  token?: AllowlistToken
  recipients: AllowlistFormRecipient[]
}

export type RecipientAllowlistFormValues = {
  entries: AllowlistTokenEntry[]
}

export const createAllowlistEntry = (
  token?: AllowlistToken,
  recipients: AllowlistFormRecipient[] = [],
): AllowlistTokenEntry => ({ id: uniqueId('allowlist-entry-'), token, recipients })

export const createDefaultAllowlistValues = (): RecipientAllowlistFormValues => ({
  entries: [createAllowlistEntry()],
})

export type RecipientAllowlistFlowData = RecipientAllowlistFormValues &
  WithConfigurationRequests & {
    rules: AllowlistRule[]
    /** The live allowlist being edited; its presence means edit mode. */
    baseline?: AllowlistEntry[]
    /** The guard holding the live allowlist's rules. */
    baselineGuard?: string
    /** What the setup or edit blocks, as the account step showed it. */
    blockedModules?: BlockedModules
  }
