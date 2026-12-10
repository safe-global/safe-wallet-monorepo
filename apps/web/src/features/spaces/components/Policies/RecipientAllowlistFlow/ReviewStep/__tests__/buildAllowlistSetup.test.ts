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
import { SAFE_SETTER_SELECTORS } from '@/features/policy-guard/public/services/guardExit'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import { buildAllowlistSetup, type AllowlistSetupInput } from '../buildAllowlistSetup'

const SEPOLIA = '11155111'
const CHAIN_WITHOUT_GUARD = '999999'
const SAFE = faker.finance.ethereumAddress()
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

describe('buildAllowlistSetup', () => {
  it('should, when the guard holds no request with the same root, only request it', () => {
    const setup = buildAllowlistSetup(input({ heldRoots: [] }))

    expect(setup.txs).toEqual([createRequestConfigurationTx(GUARD_180, setup.root)])
  })

  it('should, when the guard still holds a request with the same root, withdraw it before requesting it again', () => {
    const { root } = buildAllowlistSetup(input({ heldRoots: [] }))

    const setup = buildAllowlistSetup(input({ heldRoots: [root] }))

    expect(setup.txs).toEqual([createInvalidateRootTx(GUARD_180, root), createRequestConfigurationTx(GUARD_180, root)])
  })

  it.each([
    ['no guard is installed, as after a removal', { status: 'none' } as const],
    ['the guard is installed', { status: 'known', guardAddress: GUARD_180 } as const],
  ])("should, when %s, clear the Safe's setter rules that a removal leaves on the guard", (_, guardState) => {
    const setup = buildAllowlistSetup(input({ guardState }))

    expect(setup.configurations).toEqual(
      expect.arrayContaining(
        SAFE_SETTER_SELECTORS.map((selector) => ({
          target: SAFE,
          selector,
          operation: OperationType.Call,
          policy: ZERO_ADDRESS,
          data: '0x',
        })),
      ),
    )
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
