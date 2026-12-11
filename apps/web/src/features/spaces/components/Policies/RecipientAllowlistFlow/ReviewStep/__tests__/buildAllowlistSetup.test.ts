import { getAddress, Interface } from 'ethers'
import { faker } from '@faker-js/faker'
import { OperationType } from '@safe-global/types-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import {
  GUARD_NOT_SUPPORTED_ERROR,
  GUARD_UNAVAILABLE_ERROR,
  RECIPIENT_IS_SAFE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import {
  createInvalidateRootTx,
  createRequestConfigurationTx,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { encodeErc20TransferPolicyData } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import { getTokenCallbackHandlerAddress } from '@/features/policy-guard/public/services/fallbackHandlers'
import type { AllowlistRule, PolicyConfiguration, PolicyGuardState } from '@/features/policy-guard/public/types'
import { buildAllowlistSetup, type AllowlistSetupInput } from '../buildAllowlistSetup'

const SEPOLIA = '11155111'
const CHAIN_WITHOUT_GUARD = '999999'
const SAFE = getAddress(faker.finance.ethereumAddress())
const GUARD_180 = '0x4d1fB05cc9bcd31cCA651B2833b4E71229c31d1f'
const rules: AllowlistRule[] = [
  { tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] },
]

const input = (overrides: Partial<AllowlistSetupInput>): AllowlistSetupInput => ({
  chainId: SEPOLIA,
  safeAddress: SAFE,
  guardState: { status: 'known', guardAddress: GUARD_180 },
  rules,
  heldRoots: [],
  ...overrides,
})

const SET_GUARD = '0xe19a9dd9'
const SET_MODULE_GUARD = '0xe068df37'
const SET_FALLBACK_HANDLER = '0xf08a0323'
const TRANSFER = '0xa9059cbb'
const MULTI_SEND = '0x8d80ff0a'
const NO_DATA = '0x00000000'
const SEPOLIA_MULTI_SEND_CALL_ONLY = [
  '0xA1dabEF33b3B82c7814B6D82A79e50F4AC44102B',
  '0x40A2aCCbd92BCA938b02010E17A5b8929b49130D',
  '0x9641d764fc13c8B624c04430C7356C1C7C8102e2',
  '0xA83c336B20401Af773B6219BA5027174338D1836',
]
const USDC = getAddress(faker.finance.ethereumAddress())
const ALICE = getAddress(faker.finance.ethereumAddress())
const BOB = getAddress(faker.finance.ethereumAddress())
const TREASURY = getAddress(faker.finance.ethereumAddress())

const rule = (
  target: string,
  selector: string,
  policy: string | undefined,
  operation = OperationType.Call,
  data = '0x',
): PolicyConfiguration => ({ target, selector, operation, policy: policy ?? '', data })

const policy = (contract: Parameters<typeof getPolicyEngineAddress>[1]) => getPolicyEngineAddress(SEPOLIA, contract)

const TUPLE = 'tuple(address target, bytes4 selector, uint8 operation, address policy, bytes data)'
const calls = new Interface([
  `function configureImmediately(${TUPLE}[] configurations)`,
  'function setGuard(address)',
  'function setModuleGuard(address)',
  'function setFallbackHandler(address)',
])

const firstSetup = (overrides: Partial<AllowlistSetupInput> = {}) =>
  buildAllowlistSetup(
    input({
      guardState: { status: 'none' },
      rules: [
        { tokenAddress: USDC, recipients: [ALICE, BOB] },
        { tokenAddress: ZERO_ADDRESS, recipients: [TREASURY] },
      ],
      ...overrides,
    }),
  )

describe('buildAllowlistSetup', () => {
  it('should, when no guard is installed, configure exactly the rules of the setup transaction T1 in their order', () => {
    const { configurations } = firstSetup()

    expect(configurations).toEqual([
      rule(SAFE, SET_GUARD, ZERO_ADDRESS),
      rule(SAFE, SET_MODULE_GUARD, ZERO_ADDRESS),
      rule(SAFE, SET_FALLBACK_HANDLER, ZERO_ADDRESS),
      rule(
        USDC,
        TRANSFER,
        policy('ERC20TransferPolicy'),
        OperationType.Call,
        encodeErc20TransferPolicyData([ALICE, BOB]),
      ),
      rule(TREASURY, NO_DATA, policy('NativeTransferPolicy')),
      ...SEPOLIA_MULTI_SEND_CALL_ONLY.map((multiSend) =>
        rule(multiSend, MULTI_SEND, policy('MultiSendPolicy'), OperationType.DelegateCall),
      ),
      rule(SAFE, NO_DATA, policy('AllowPolicy')),
      rule(ZERO_ADDRESS, NO_DATA, policy('DenyPolicy')),
      rule(ZERO_ADDRESS, NO_DATA, policy('DenyPolicy'), OperationType.DelegateCall),
    ])
  })

  it('should, when no guard is installed, submit configureImmediately with the configurations, then setGuard and setModuleGuard to the guard and setFallbackHandler to the token callback handler', () => {
    const guard = getPolicyGuardAddress(SEPOLIA)

    const { txs, configurations } = firstSetup()

    const decoded = txs.map((tx) => ({ to: tx.to, call: calls.parseTransaction({ data: tx.data }) }))
    expect(decoded.map(({ to, call }) => [to, call?.name])).toEqual([
      [guard, 'configureImmediately'],
      [SAFE, 'setGuard'],
      [SAFE, 'setModuleGuard'],
      [SAFE, 'setFallbackHandler'],
    ])
    expect(decoded[0].call?.args[0].map((entry: unknown[]) => [...entry])).toEqual(
      configurations.map(({ target, selector, operation, policy, data }) => [
        target,
        selector,
        BigInt(operation),
        policy,
        data,
      ]),
    )
    expect(decoded.slice(1).map(({ call }) => call?.args[0])).toEqual([
      guard,
      guard,
      getTokenCallbackHandlerAddress(SEPOLIA),
    ])
  })

  it('should, when no guard is installed, leave no rule that lets the Safe call setGuard, setModuleGuard or setFallbackHandler', () => {
    const { configurations } = firstSetup()

    const setterRules = configurations.filter(({ selector }) =>
      [SET_GUARD, SET_MODULE_GUARD, SET_FALLBACK_HANDLER].includes(selector),
    )
    expect(setterRules.map(({ policy }) => policy)).toEqual([ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS])
  })

  it.each<PolicyGuardState>([
    { status: 'known', guardAddress: GUARD_180 },
    { status: 'partial', missingSlot: 'module', guardAddress: GUARD_180 },
  ])(
    'should, when the guard is $status, request the deletes of the three setter rules before the rules of the allowlist',
    (guardState) => {
      const { configurations } = buildAllowlistSetup(
        input({ guardState, rules: [{ tokenAddress: USDC, recipients: [ALICE] }] }),
      )

      expect(configurations).toEqual([
        rule(SAFE, SET_GUARD, ZERO_ADDRESS),
        rule(SAFE, SET_MODULE_GUARD, ZERO_ADDRESS),
        rule(SAFE, SET_FALLBACK_HANDLER, ZERO_ADDRESS),
        rule(USDC, TRANSFER, policy('ERC20TransferPolicy'), OperationType.Call, encodeErc20TransferPolicyData([ALICE])),
      ])
    },
  )

  it('should, when the guard holds no request with the same root, only request it', () => {
    const setup = buildAllowlistSetup(input({ heldRoots: [] }))

    expect(setup.txs).toEqual([createRequestConfigurationTx(GUARD_180, setup.root)])
  })

  it('should, when the guard still holds a request with the same root, withdraw it before requesting it again', () => {
    const { root } = buildAllowlistSetup(input({ heldRoots: [] }))

    const setup = buildAllowlistSetup(input({ heldRoots: [root] }))

    expect(setup.txs).toEqual([createInvalidateRootTx(GUARD_180, root), createRequestConfigurationTx(GUARD_180, root)])
  })

  it('should, when an edit targets another guard than the one holding the rules in force, throw the not-supported error', () => {
    const edit = { rulesInForce: rules, guardAddress: faker.finance.ethereumAddress() }

    expect(() => buildAllowlistSetup(input({ edit }))).toThrow(GUARD_NOT_SUPPORTED_ERROR)
  })

  it.each([
    ['a first setup', { guardState: { status: 'none' as const } }],
    ['an edit', { edit: { rulesInForce: rules, guardAddress: GUARD_180 } }],
  ])('should, when a rule of %s has the Safe as a recipient, throw the Safe-recipient error', (_, overrides) => {
    const withSafe = [{ tokenAddress: rules[0].tokenAddress, recipients: [SAFE.toLowerCase()] }]

    expect(() => buildAllowlistSetup(input({ ...overrides, rules: withSafe }))).toThrow(RECIPIENT_IS_SAFE_ERROR)
  })

  it('should, when the chain has no guard to install, throw the unavailable error', () => {
    expect(() => buildAllowlistSetup(input({ chainId: CHAIN_WITHOUT_GUARD, guardState: { status: 'none' } }))).toThrow(
      GUARD_UNAVAILABLE_ERROR,
    )
  })

  it('should, when another guard is installed and the chain has no guard to install, throw the not-supported error', () => {
    const guardState = {
      status: 'unknown' as const,
      foreignGuards: [{ slot: 'transaction' as const, address: faker.finance.ethereumAddress() }],
    }

    expect(() => buildAllowlistSetup(input({ chainId: CHAIN_WITHOUT_GUARD, guardState }))).toThrow(
      GUARD_NOT_SUPPORTED_ERROR,
    )
  })
})
