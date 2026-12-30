import { BridgeStatus, ContractStatus, RecipientStatus, type Severity } from './types'
import { capitalise, formatCount, pluralise } from './utils/stringUtils'

// Widget title for each severity
export const SEVERITY_TO_TITLE: Record<Severity, string> = {
  CRITICAL: 'Risk detected',
  WARN: 'Issues found',
  INFO: 'Review details',
  OK: 'Checks passed',
  ERROR: 'Checks unavailable',
}

// Statuses reportable for multiple recipients at once (backend-driven). The client-only
// RESEMBLES_TRUSTED_ADDRESS is excluded — address-poisoning renders per-address, never consolidated.
type MultiResultStatus =
  Exclude<RecipientStatus, RecipientStatus.RESEMBLES_TRUSTED_ADDRESS> | BridgeStatus | ContractStatus

// Builds a plural summary like "3 addresses …" for a consolidated group.
type MultiResultDescription = (count: number, total?: number, tokens?: string) => string

// Description builder per multi-recipient status (undefined = no summary line for that status).
export const MULTI_RESULT_DESCRIPTION: Record<MultiResultStatus, MultiResultDescription | undefined> = {
  [RecipientStatus.KNOWN_RECIPIENT]: (number, totalNumber) =>
    `${capitalise(formatCount(number, 'address', totalNumber, 'addresses'))} ${
      number === 1 ? 'is' : 'are'
    } in your address book or a Safe you own.`,
  [RecipientStatus.UNKNOWN_RECIPIENT]: (number, totalNumber) =>
    `${capitalise(formatCount(number, 'address', totalNumber, 'addresses'))} ${
      number === 1 ? 'is' : 'are'
    } not in your address book or a Safe you own.`,
  [RecipientStatus.LOW_ACTIVITY]: (number, totalNumber) =>
    `${capitalise(formatCount(number, 'address', totalNumber, 'addresses'))} ${
      number === 1 ? 'has' : 'have'
    } few transactions.`,
  [RecipientStatus.NEW_RECIPIENT]: (number, totalNumber) =>
    `You are interacting with ${formatCount(number, 'address', totalNumber, 'addresses')} for the first time.`,
  [RecipientStatus.RECURRING_RECIPIENT]: (number, totalNumber) =>
    `You have interacted with ${formatCount(number, 'address', totalNumber, 'addresses')} before.`,
  [RecipientStatus.ON_ALLOWLIST]: (number, totalNumber) =>
    `${capitalise(formatCount(number, 'recipient', totalNumber))} ${
      number === 1 ? 'is' : 'are'
    } on the recipient allowlist.`,
  [RecipientStatus.NOT_ON_ALLOWLIST]: (number, totalNumber, tokens = 'the token they would receive') =>
    `${number === totalNumber ? capitalise(formatCount(number, 'recipient', totalNumber)) : `${number} of ${totalNumber} recipients`} ${
      number === 1 ? 'is' : 'are'
    } not on the recipient allowlist for ${tokens}. The whole transaction will fail.`,
  [RecipientStatus.BLOCKED_BY_ALLOWLIST]: undefined,
  [RecipientStatus.TRANSACTION_BLOCKED_BY_ALLOWLIST]: undefined,
  [BridgeStatus.INCOMPATIBLE_SAFE]: (number, totalNumber) =>
    `${capitalise(
      formatCount(number, 'Safe account', totalNumber),
    )} cannot be created on the destination chain. You will not be able to claim ownership of the same address. Funds sent may be inaccessible.`,
  [BridgeStatus.MISSING_OWNERSHIP]: (number, totalNumber) =>
    `${capitalise(formatCount(number, 'Safe account', totalNumber))} ${
      number === 1 ? 'is' : 'are'
    } not activated on the target chain. First, create the ${pluralise(
      number,
      'Safe',
    )}, execute a test transaction, and then proceed with bridging. Funds sent may be inaccessible.`,
  [BridgeStatus.UNSUPPORTED_NETWORK]: (number, totalNumber) =>
    `app.safe.global does not support the network for ${formatCount(
      number,
      'recipient',
      totalNumber,
    )}. Unless you have a wallet deployed there, we recommend not to bridge. Funds sent may be inaccessible.`,
  [BridgeStatus.DIFFERENT_SAFE_SETUP]: (number, totalNumber) =>
    `Your Safe exists on the target chain for ${formatCount(
      number,
      'recipient',
      totalNumber,
    )} but with a different configuration. Review carefully before proceeding. Funds sent may be inaccessible if the setup is incorrect.`,
  [ContractStatus.VERIFIED]: (number, totalNumber) =>
    `${capitalise(formatCount(number, 'contract', totalNumber))} ${number === 1 ? 'is' : 'are'} verified.`,
  [ContractStatus.NOT_VERIFIED]: (number, totalNumber) =>
    `${capitalise(formatCount(number, 'contract', totalNumber))} ${number === 1 ? 'is' : 'are'} not verified yet.`,
  [ContractStatus.NEW_CONTRACT]: (number, totalNumber) =>
    `You are interacting with ${formatCount(number, 'contract', totalNumber)} for the first time.`,
  [ContractStatus.KNOWN_CONTRACT]: (number, totalNumber) =>
    `You have interacted with ${formatCount(number, 'contract', totalNumber)} before.`,
  [ContractStatus.UNEXPECTED_DELEGATECALL]: (number) =>
    `${capitalise(formatCount(number, 'unexpected delegateCall'))} detected.`,
  [ContractStatus.NOT_VERIFIED_BY_SAFE]: (number, totalNumber) =>
    `${capitalise(formatCount(number, 'contract', totalNumber))} ${
      number === 1 ? 'has' : 'have'
    } not been interacted with on Safe{Wallet}. If verified, ${
      number === 1 ? 'it' : 'they'
    } will be marked as such after the first transaction.`,
  [ContractStatus.VERIFICATION_UNAVAILABLE]: undefined,
  [ContractStatus.UNOFFICIAL_FALLBACK_HANDLER]: (number, totalNumber) =>
    `Verify ${formatCount(number, 'fallback handler', totalNumber, undefined, 'all')} ${number === 1 ? 'is' : 'are'} trusted and secure before proceeding.`,
}
