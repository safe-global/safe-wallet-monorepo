import { dataLength } from 'ethers'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import {
  CHANGE_TOO_LARGE_ERROR,
  REMOVAL_TOO_LARGE_ERROR,
  TOO_MANY_CONFIGURATIONS_ERROR,
  TRANSACTION_TOO_LARGE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import {
  encodeErc20TransferPolicyData,
  MAX_POLICY_CONFIGURATIONS,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  estimateConfigurationGas,
  MAX_CONFIGURATION_DATA_BYTES,
  MAX_TRANSACTION_GAS,
} from '@/features/policy-guard/public/services/allowlistLimits'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import { SAFE_SETTER_SELECTORS } from '@/features/policy-guard/public/services/guardExit'
import { createAllowlistEntry, type AllowlistTokenEntry } from '../../types'
import { buildAllowlistSetup } from '../../ReviewStep/buildAllowlistSetup'
import { buildAllowlistRules } from '../allowlistForm'
import { getAllowlistCapacity, type AllowlistCapacityContext } from '../allowlistCapacity'

const SEPOLIA = '11155111'
const SAFE = fakerChecksummedAddress()
const GUARD = fakerChecksummedAddress()

const FIRST_SETUP: AllowlistCapacityContext = {
  chainId: SEPOLIA,
  safeAddress: SAFE,
  guardState: { status: 'none' },
}

const FIRST_SETUP_DEFAULT_RULES = createAllowlistSetupTxs({
  ...FIRST_SETUP,
  guardAddress: GUARD,
  configurations: [],
}).configurations.length
const MAX_ETH_RECIPIENTS_IN_FIRST_SETUP = MAX_POLICY_CONFIGURATIONS - FIRST_SETUP_DEFAULT_RULES
const MAX_ETH_RECIPIENTS_IN_EDIT = MAX_POLICY_CONFIGURATIONS - SAFE_SETTER_SELECTORS.length
const REMOVAL_RULES_PER_TOKEN = 2
const MAX_TOKENS = Math.floor((MAX_POLICY_CONFIGURATIONS - SAFE_SETTER_SELECTORS.length) / REMOVAL_RULES_PER_TOKEN)

const addresses = (count: number): string[] => Array.from({ length: count }, () => fakerChecksummedAddress())

const ruleBytes = (recipientCount: number): number =>
  dataLength(encodeErc20TransferPolicyData(addresses(recipientCount)))
const MAX_RECIPIENTS_PER_TOKEN = Math.floor(
  (MAX_CONFIGURATION_DATA_BYTES - ruleBytes(0)) / (ruleBytes(1) - ruleBytes(0)),
)

const card = (tokenAddress: string, recipients: string[]): AllowlistTokenEntry =>
  createAllowlistEntry(
    { address: tokenAddress, symbol: 'TKN' },
    recipients.map((address) => ({ address })),
  )
const ethCard = (recipients: string[]) => card(ZERO_ADDRESS, recipients)
const tokenCard = (recipients: string[]) => card(fakerChecksummedAddress(), recipients)

const editOf = (rulesInForce: { tokenAddress: string; recipients: string[] }[]): AllowlistCapacityContext => ({
  ...FIRST_SETUP,
  guardState: { status: 'known', guardAddress: GUARD },
  edit: { rulesInForce, guardAddress: GUARD },
})

const gasOf = (entries: AllowlistTokenEntry[], context: AllowlistCapacityContext): number =>
  estimateConfigurationGas(
    buildAllowlistSetup({ ...context, rules: buildAllowlistRules([], { entries }), heldRoots: [] }).configurations,
  )
const GAS_OF_ONE_RECIPIENT = gasOf([tokenCard(addresses(1))], FIRST_SETUP)
const GAS_PER_RECIPIENT = gasOf([tokenCard(addresses(2))], FIRST_SETUP) - GAS_OF_ONE_RECIPIENT
const recipientsThatFillUp = (gasWithOneRecipient: number): number =>
  1 + Math.floor((MAX_TRANSACTION_GAS - gasWithOneRecipient) / GAS_PER_RECIPIENT)
const MAX_TOKEN_RECIPIENTS_IN_FIRST_SETUP = recipientsThatFillUp(GAS_OF_ONE_RECIPIENT)

describe('getAllowlistCapacity', () => {
  it('leaves room for tokens and recipients in a small first setup', () => {
    const entries = [ethCard(addresses(2)), tokenCard(addresses(3))]

    expect(getAllowlistCapacity(entries, FIRST_SETUP)).toEqual({ canAddToken: true, fullEntryIds: [] })
  })

  it('leaves room for one more ETH recipient one below the limit of a first setup', () => {
    const entries = [ethCard(addresses(MAX_ETH_RECIPIENTS_IN_FIRST_SETUP - 1))]

    expect(getAllowlistCapacity(entries, FIRST_SETUP).fullEntryIds).toEqual([])
  })

  it('takes no token and no recipient when the ETH recipients of a first setup reach the limit', () => {
    const eth = ethCard(addresses(MAX_ETH_RECIPIENTS_IN_FIRST_SETUP))

    expect(getAllowlistCapacity([eth], FIRST_SETUP)).toEqual({ canAddToken: false, fullEntryIds: [eth.id] })
  })

  it('names the error of the review when a first setup has one ETH recipient too many', () => {
    const entries = [ethCard(addresses(MAX_ETH_RECIPIENTS_IN_FIRST_SETUP + 1))]

    expect(getAllowlistCapacity(entries, FIRST_SETUP).error).toBe(TOO_MANY_CONFIGURATIONS_ERROR)
  })

  it('takes no more recipients when a token uses the gas of one transaction', () => {
    const token = tokenCard(addresses(MAX_TOKEN_RECIPIENTS_IN_FIRST_SETUP))

    expect(getAllowlistCapacity([token], FIRST_SETUP)).toEqual({ canAddToken: false, fullEntryIds: [token.id] })
  })

  it('names the error of the review when a token needs more gas than one transaction has', () => {
    const entries = [tokenCard(addresses(MAX_TOKEN_RECIPIENTS_IN_FIRST_SETUP + 1))]

    expect(getAllowlistCapacity(entries, FIRST_SETUP).error).toBe(TRANSACTION_TOO_LARGE_ERROR)
  })

  it('takes more recipients of a token but no more of ETH when another rule would not fit into the removal', () => {
    const eth = ethCard(addresses(1))
    const tokens = Array.from({ length: MAX_TOKENS }, () => tokenCard(addresses(1)))

    expect(getAllowlistCapacity([eth, ...tokens], FIRST_SETUP)).toEqual({ canAddToken: false, fullEntryIds: [eth.id] })
  })

  it('still takes ETH when no other token fits', () => {
    const entries = Array.from({ length: MAX_TOKENS }, () => tokenCard(addresses(1)))

    expect(getAllowlistCapacity(entries, FIRST_SETUP).canAddToken).toBe(true)
  })

  it('names the error of the review when one token too many could not be removed later', () => {
    const entries = Array.from({ length: MAX_TOKENS + 1 }, () => tokenCard(addresses(1)))

    expect(getAllowlistCapacity(entries, FIRST_SETUP).error).toBe(REMOVAL_TOO_LARGE_ERROR)
  })

  it('counts a card without a token as one of the tokens', () => {
    const eth = ethCard(addresses(1))
    const tokens = Array.from({ length: MAX_TOKENS - 1 }, () => tokenCard(addresses(1)))

    expect(getAllowlistCapacity([eth, ...tokens], FIRST_SETUP).canAddToken).toBe(true)
    expect(getAllowlistCapacity([eth, ...tokens, createAllowlistEntry()], FIRST_SETUP).canAddToken).toBe(false)
  })

  it('leaves the first recipient of an empty card open when the filled cards of an edit are full', () => {
    const inForce = { tokenAddress: fakerChecksummedAddress(), recipients: addresses(1) }
    const context = editOf([inForce])
    const untouched = card(inForce.tokenAddress, inForce.recipients)
    const gasWithOneRecipient = gasOf([untouched, tokenCard(addresses(1)), tokenCard(addresses(1))], context)
    const filled = tokenCard(addresses(recipientsThatFillUp(gasWithOneRecipient)))
    const empty = tokenCard([])

    expect(getAllowlistCapacity([untouched, filled, empty], context)).toEqual({
      canAddToken: false,
      fullEntryIds: [untouched.id, filled.id],
    })
  })

  it('closes only the unchanged token of an edit when one more recipient fits but another rule does not', () => {
    const inForce = [1, 2].map(() => ({ tokenAddress: fakerChecksummedAddress(), recipients: addresses(1) }))
    const context = editOf(inForce)
    const [grown, unchanged] = inForce.map(({ tokenAddress, recipients }) => card(tokenAddress, recipients))
    grown.recipients = [...grown.recipients, ...addresses(1).map((address) => ({ address }))]
    const addedAtLimit = recipientsThatFillUp(gasOf([grown, unchanged], context))
    grown.recipients = [...grown.recipients, ...addresses(addedAtLimit - 2).map((address) => ({ address }))]

    expect(getAllowlistCapacity([grown, unchanged], context).fullEntryIds).toEqual([unchanged.id])
  })

  it.each([
    ['first', (atLimit: AllowlistTokenEntry, other: AllowlistTokenEntry) => [atLimit, other]],
    ['last', (atLimit: AllowlistTokenEntry, other: AllowlistTokenEntry) => [other, atLimit]],
  ])('closes only the token at its own limit when its card comes %s', (_, order) => {
    const inForce = [MAX_RECIPIENTS_PER_TOKEN, 1].map((count) => ({
      tokenAddress: fakerChecksummedAddress(),
      recipients: addresses(count),
    }))
    const [atLimit, other] = inForce.map(({ tokenAddress, recipients }) => card(tokenAddress, recipients))

    expect(getAllowlistCapacity(order(atLimit, other), editOf(inForce)).fullEntryIds).toEqual([atLimit.id])
  })

  it('uses the limit of an edit when the rules in force are most of the allowlist', () => {
    const inForce = addresses(MAX_ETH_RECIPIENTS_IN_EDIT - 1)
    const context = editOf([{ tokenAddress: ZERO_ADDRESS, recipients: inForce }])
    const eth = ethCard([...inForce, ...addresses(1)])

    expect(getAllowlistCapacity([ethCard(inForce)], context).fullEntryIds).toEqual([])
    expect(getAllowlistCapacity([eth], context)).toEqual({ canAddToken: false, fullEntryIds: [eth.id] })
  })

  it('asks for fewer changes when an edit adds too many recipients at once', () => {
    const inForce = { tokenAddress: fakerChecksummedAddress(), recipients: addresses(1) }
    const entries = [card(inForce.tokenAddress, [...inForce.recipients, ...addresses(200)])]

    expect(getAllowlistCapacity(entries, editOf([inForce])).error).toBe(CHANGE_TOO_LARGE_ERROR)
  })

  it('asks for fewer changes when the tokens taken out and the ETH recipients added need too many rules', () => {
    const kept = { tokenAddress: fakerChecksummedAddress(), recipients: addresses(1) }
    const removedTokens = Array.from({ length: MAX_TOKENS - 1 }, () => ({
      tokenAddress: fakerChecksummedAddress(),
      recipients: addresses(1),
    }))
    const rulesLeft = MAX_POLICY_CONFIGURATIONS - removedTokens.length * REMOVAL_RULES_PER_TOKEN
    const entries = [card(kept.tokenAddress, kept.recipients), ethCard(addresses(rulesLeft + 1))]

    expect(getAllowlistCapacity(entries, editOf([kept, ...removedTokens])).error).toBe(CHANGE_TOO_LARGE_ERROR)
  })

  it('asks for a smaller allowlist when the edited allowlist could not be removed later', () => {
    const inForce = addresses(MAX_ETH_RECIPIENTS_IN_EDIT)
    const context = editOf([{ tokenAddress: ZERO_ADDRESS, recipients: inForce }])

    expect(getAllowlistCapacity([ethCard([...inForce, ...addresses(1)])], context).error).toBe(REMOVAL_TOO_LARGE_ERROR)
  })

  it('asks for a smaller allowlist when an edit adds more than any allowlist can hold', () => {
    const inForce = addresses(1)
    const context = editOf([{ tokenAddress: ZERO_ADDRESS, recipients: inForce }])
    const entries = [ethCard([...inForce, ...addresses(MAX_POLICY_CONFIGURATIONS + 1)])]

    expect(getAllowlistCapacity(entries, context).error).toBe(REMOVAL_TOO_LARGE_ERROR)
  })

  it('lets an edit shrink an allowlist that is already too large to remove', () => {
    const inForce = [1, 2].map(() => ({ tokenAddress: fakerChecksummedAddress(), recipients: addresses(700) }))
    const [shrunk, untouched] = inForce.map(({ tokenAddress, recipients }) => card(tokenAddress, recipients))
    shrunk.recipients = shrunk.recipients.slice(100)

    expect(getAllowlistCapacity([shrunk, untouched], editOf(inForce))).toEqual({
      canAddToken: false,
      fullEntryIds: [untouched.id],
    })
  })

  it('lets the user put a recipient back when the edit takes too many out', () => {
    const tokenAddress = fakerChecksummedAddress()
    const inForce = addresses(200)
    const context = editOf([{ tokenAddress, recipients: inForce }])

    const { error, fullEntryIds } = getAllowlistCapacity([card(tokenAddress, inForce.slice(0, 1))], context)

    expect(error).toBe(CHANGE_TOO_LARGE_ERROR)
    expect(fullEntryIds).toEqual([])
  })

  it('lets the user put a token back when the edit takes too much out', () => {
    const context = editOf([{ tokenAddress: fakerChecksummedAddress(), recipients: addresses(200) }])

    const { error, canAddToken } = getAllowlistCapacity([tokenCard(addresses(1))], context)

    expect(error).toBe(CHANGE_TOO_LARGE_ERROR)
    expect(canAddToken).toBe(true)
  })
})
