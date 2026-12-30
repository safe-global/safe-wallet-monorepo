import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import {
  TOO_MANY_CONFIGURATIONS_ERROR,
  TOO_MANY_RECIPIENTS_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { AllowlistRule, PolicyConfiguration } from '../types'
import { decodeErc20TransferPolicyData, MAX_POLICY_CONFIGURATIONS } from './allowlistConfigurations'
import { SAFE_SETTER_SELECTORS } from './guardExit'

/** What the gateway stores for one rule. */
export const MAX_CONFIGURATION_DATA_BYTES = 65_536
/** What one token rule can hold: its data has 64 bytes, and 64 more per recipient. */
export const MAX_RECIPIENTS_PER_TOKEN = (MAX_CONFIGURATION_DATA_BYTES - 64) / 64
/** What one transaction can use on Ethereum. */
export const MAX_TRANSACTION_GAS = 16_777_216

// Measured on Sepolia for a first setup; an apply that adds rules costs about the same per rule and recipient
const BASE_GAS = 406_000
const GAS_PER_RULE = 119_000
const GAS_PER_RECIPIENT = 112_000

// Measured on Sepolia for the transaction that applies a removal
const REMOVAL_BASE_GAS = 400_000
const REMOVAL_GAS_PER_RULE = 17_500
const REMOVAL_GAS_PER_RECIPIENT = 15_250
const REMOVAL_GAS_PER_SIGNATURE = 8_100
// Not the current threshold, because it can rise until the removal
const RESERVED_REMOVAL_SIGNATURES = 50

const REMOVAL_SETTER_RULES = SAFE_SETTER_SELECTORS.length

const dataBytes = (data: string): number => (data.length - 2) / 2

// Only ERC-20 transfer rules carry recipients; other data counts as none
const countRecipients = ({ data }: PolicyConfiguration): number => {
  if (dataBytes(data) === 0) {
    return 0
  }
  const { recipients, revoked } = decodeErc20TransferPolicyData(data)
  return recipients.length + revoked.length
}

/** The gas of one transaction that sets `configurations`, rounded up. */
export const estimateConfigurationGas = (configurations: PolicyConfiguration[]): number =>
  BASE_GAS +
  configurations.length * GAS_PER_RULE +
  configurations.reduce((sum, configuration) => sum + countRecipients(configuration), 0) * GAS_PER_RECIPIENT

/** Why the gateway would not store `configurations` as one request, if it would not. */
export const getConfigurationLimitError = (configurations: PolicyConfiguration[]): string | undefined => {
  if (configurations.length > MAX_POLICY_CONFIGURATIONS) {
    return TOO_MANY_CONFIGURATIONS_ERROR
  }
  if (configurations.some(({ data }) => dataBytes(data) > MAX_CONFIGURATION_DATA_BYTES)) {
    return TOO_MANY_RECIPIENTS_ERROR
  }
  return undefined
}

/** Mirrors buildAllowlistRemovalConfigurations: two rules per token, one per ETH recipient and the Safe setters. */
export const isAllowlistRemovable = (rules: AllowlistRule[]): boolean => {
  const tokenRules = rules.filter(({ tokenAddress }) => !sameAddress(tokenAddress, ZERO_ADDRESS))
  const ethRecipients = rules.filter(({ tokenAddress }) => sameAddress(tokenAddress, ZERO_ADDRESS))
  const removalRules =
    tokenRules.length * 2 + ethRecipients.flatMap(({ recipients }) => recipients).length + REMOVAL_SETTER_RULES

  const tokenRecipients = tokenRules.flatMap(({ recipients }) => recipients).length
  const removalGas =
    REMOVAL_BASE_GAS +
    RESERVED_REMOVAL_SIGNATURES * REMOVAL_GAS_PER_SIGNATURE +
    removalRules * REMOVAL_GAS_PER_RULE +
    tokenRecipients * REMOVAL_GAS_PER_RECIPIENT

  return (
    removalRules <= MAX_POLICY_CONFIGURATIONS &&
    removalGas <= MAX_TRANSACTION_GAS &&
    tokenRules.every(({ recipients }) => recipients.length <= MAX_RECIPIENTS_PER_TOKEN)
  )
}
