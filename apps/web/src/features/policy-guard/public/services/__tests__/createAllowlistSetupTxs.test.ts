import { getAddress, Interface } from 'ethers'
import { faker } from '@faker-js/faker'
import { allowlistError, allowlistInputError } from '@/tests/allowlistError'
import { OperationType } from '@safe-global/types-kit'
import {
  ALLOWLIST_UNAVAILABLE_ERROR,
  GUARD_NOT_SUPPORTED_ERROR,
  TOO_MANY_CONFIGURATIONS_ERROR,
  TRANSACTION_TOO_LARGE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration, PolicyGuardState } from '../../types'
import { encodeErc20TransferPolicyData, MAX_POLICY_CONFIGURATIONS } from '../allowlistConfigurations'
import { createAllowlistSetupTxs } from '../createAllowlistSetupTxs'
import { withFirstSetupDefaults } from '../../../services/firstSetupDefaults'
import { getConfigurationRoot } from '../policyGuardEncoders'
import * as fallbackHandlers from '../fallbackHandlers'

const TUPLE = 'tuple(address target, bytes4 selector, uint8 operation, address policy, bytes data)'
const iface = new Interface([
  `function configureImmediately(${TUPLE}[] configurations)`,
  'function requestConfiguration(bytes32 configureRoot)',
  'function setGuard(address)',
  'function setModuleGuard(address)',
  'function setFallbackHandler(address)',
])

const chainId = '11155111'
const TOKEN_CALLBACK_HANDLER = '0x54e86d004d71a8D2112ec75FaCE57D730b0433F3'
const safeAddress = getAddress(faker.finance.ethereumAddress())
const guardAddress = getAddress(faker.finance.ethereumAddress())
const configurations: PolicyConfiguration[] = [
  {
    target: getAddress(faker.finance.ethereumAddress()),
    selector: '0xa9059cbb',
    operation: OperationType.Call,
    policy: getAddress(faker.finance.ethereumAddress()),
    data: '0x1234',
  },
]

const setup = (guardState: PolicyGuardState, input = configurations) =>
  createAllowlistSetupTxs({ chainId, safeAddress, guardAddress, guardState, configurations: input })

const build = (guardState: PolicyGuardState) => setup(guardState).txs

const describeCalls = (guardState: PolicyGuardState) =>
  build(guardState).map((tx) => ({ to: tx.to, name: iface.parseTransaction({ data: tx.data })?.name }))

const toTuple = ({ target, selector, operation, policy, data }: PolicyConfiguration) => [
  target,
  selector,
  BigInt(operation),
  policy,
  data,
]

describe('createAllowlistSetupTxs', () => {
  it('configures immediately, then sets both guard slots and the fallback handler, when no guard is installed', () => {
    expect(describeCalls({ status: 'none' })).toEqual([
      { to: guardAddress, name: 'configureImmediately' },
      { to: safeAddress, name: 'setGuard' },
      { to: safeAddress, name: 'setModuleGuard' },
      { to: safeAddress, name: 'setFallbackHandler' },
    ])
  })

  it('should set the TokenCallbackHandler, when the Safe uses another fallback handler', () => {
    const { txs } = createAllowlistSetupTxs({
      chainId,
      safeAddress,
      guardAddress,
      guardState: { status: 'none' },
      configurations,
      currentFallbackHandler: getAddress(faker.finance.ethereumAddress()),
    })

    expect(iface.parseTransaction({ data: txs[3].data })?.args[0]).toBe(TOKEN_CALLBACK_HANDLER)
  })

  it('should leave the fallback handler out, when the Safe already uses the TokenCallbackHandler', () => {
    const { txs } = createAllowlistSetupTxs({
      chainId,
      safeAddress,
      guardAddress,
      guardState: { status: 'none' },
      configurations,
      currentFallbackHandler: TOKEN_CALLBACK_HANDLER.toLowerCase(),
    })

    expect(txs.map((tx) => iface.parseTransaction({ data: tx.data })?.name)).toEqual([
      'configureImmediately',
      'setGuard',
      'setModuleGuard',
    ])
  })

  it('installs the MultiSend bindings and both fallbacks on a first setup, and returns them with their root', () => {
    const { txs, configurations: installed, root } = setup({ status: 'none' })
    const expected = withFirstSetupDefaults(chainId, safeAddress, configurations)

    const configured = iface.parseTransaction({ data: txs[0].data })?.args[0]
    expect(configured.map((tuple: unknown[]) => [...tuple])).toEqual(expected.map(toTuple))
    expect(installed).toEqual(expected)
    expect(root).toBe(getConfigurationRoot(expected))
    expect(expected.length).toBeGreaterThan(configurations.length)
  })

  it('counts the first-setup defaults towards the maximum', () => {
    const defaults = withFirstSetupDefaults(chainId, safeAddress, []).length
    const many = Array.from({ length: MAX_POLICY_CONFIGURATIONS - defaults + 1 }, (_, i) => ({
      ...configurations[0],
      target: getAddress(`0x${(i + 1).toString(16).padStart(40, '0')}`),
    }))

    expect(() => setup({ status: 'known', guardAddress }, many)).not.toThrow()
    expect(() => setup({ status: 'none' }, many)).toThrow(allowlistInputError(TOO_MANY_CONFIGURATIONS_ERROR))
    expect(() => setup({ status: 'none' }, many.slice(1))).not.toThrow()
  })

  it('should refuse a first setup, when it needs more gas than one transaction holds', () => {
    const recipients = Array.from({ length: 143 }, () => getAddress(faker.finance.ethereumAddress()))
    const large = [{ ...configurations[0], data: encodeErc20TransferPolicyData(recipients) }]

    expect(() => setup({ status: 'none' }, large)).toThrow(allowlistInputError(TRANSACTION_TOO_LARGE_ERROR))
  })

  it('should refuse a change, when its later apply needs more gas than one transaction holds', () => {
    const recipients = Array.from({ length: 146 }, () => getAddress(faker.finance.ethereumAddress()))
    const large = [{ ...configurations[0], data: encodeErc20TransferPolicyData(recipients) }]

    expect(() => setup({ status: 'known', guardAddress }, large)).toThrow(
      allowlistInputError(TRANSACTION_TOO_LARGE_ERROR),
    )
  })

  it('should refuse a first setup, when the chain has no token callback handler', () => {
    jest.spyOn(fallbackHandlers, 'getTokenCallbackHandlerAddress').mockReturnValueOnce(undefined)

    expect(() => setup({ status: 'none' })).toThrow(allowlistError(ALLOWLIST_UNAVAILABLE_ERROR))
  })

  it('only requests the configuration root when both slots are set', () => {
    const txs = build({ status: 'known', guardAddress })

    expect(describeCalls({ status: 'known', guardAddress })).toEqual([
      { to: guardAddress, name: 'requestConfiguration' },
    ])
    expect(iface.parseTransaction({ data: txs[0].data })?.args[0]).toBe(getConfigurationRoot(configurations))
  })

  it.each(['module', 'transaction'] as const)(
    'should, when only the %s guard slot is missing, throw instead of building a setup',
    (missingSlot) => {
      expect(() => build({ status: 'partial', missingSlot, guardAddress })).toThrow(
        allowlistError(GUARD_NOT_SUPPORTED_ERROR),
      )
    },
  )

  it('returns only the given configurations and their root when both slots are set, adding no defaults', () => {
    const { configurations: requested, root } = setup({ status: 'known', guardAddress })

    expect(requested).toEqual(configurations)
    expect(root).toBe(getConfigurationRoot(configurations))
  })

  it('should return no request to store for a first setup, since it configures immediately', () => {
    expect(setup({ status: 'none' }).requests).toEqual([])
  })

  it('should return the requested configurations and their root to store, when both slots are set', () => {
    const { configurations: requested, root, requests } = setup({ status: 'known', guardAddress })

    expect(requests).toEqual([{ configurations: requested, root }])
  })

  it('throws for a foreign guard', () => {
    expect(() => build({ status: 'unknown', foreignGuards: [] })).toThrow(allowlistError(GUARD_NOT_SUPPORTED_ERROR))
  })

  it('throws for an unsupported Safe', () => {
    expect(() => build({ status: 'unsupported' })).toThrow(allowlistError(GUARD_NOT_SUPPORTED_ERROR))
  })
})
