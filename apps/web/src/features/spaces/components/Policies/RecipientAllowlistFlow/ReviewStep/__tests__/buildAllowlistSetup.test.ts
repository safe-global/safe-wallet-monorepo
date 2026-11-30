import { faker } from '@faker-js/faker'
import {
  GUARD_NOT_SUPPORTED_ERROR,
  GUARD_UNAVAILABLE_ERROR,
  RECIPIENT_IS_SAFE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import {
  createInvalidateRootTx,
  createRequestConfigurationTx,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import type { AllowlistRule } from '../../types'
import { buildAllowlistSetup, type AllowlistSetupInput } from '../buildAllowlistSetup'

const SEPOLIA = '11155111'
const CHAIN_WITHOUT_GUARD = '999999'
const SAFE = faker.finance.ethereumAddress()
const INSTALLED_GUARD = '0x4d1fB05cc9bcd31cCA651B2833b4E71229c31d1f'
const rules: AllowlistRule[] = [
  { tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] },
]

const input = (overrides: Partial<AllowlistSetupInput>): AllowlistSetupInput => ({
  chainId: SEPOLIA,
  safeAddress: SAFE,
  guardState: { status: 'known', guardAddress: INSTALLED_GUARD },
  rules,
  heldRoots: [],
  ...overrides,
})

describe('buildAllowlistSetup', () => {
  it('should, when the guard holds no request with the same root, only request it', () => {
    const setup = buildAllowlistSetup(input({ heldRoots: [] }))

    expect(setup.txs).toEqual([createRequestConfigurationTx(INSTALLED_GUARD, setup.root)])
  })

  it('should, when the guard still holds a request with the same root, withdraw it before requesting it again', () => {
    const { root } = buildAllowlistSetup(input({ heldRoots: [] }))

    const setup = buildAllowlistSetup(input({ heldRoots: [root] }))

    expect(setup.txs).toEqual([
      createInvalidateRootTx(INSTALLED_GUARD, root),
      createRequestConfigurationTx(INSTALLED_GUARD, root),
    ])
  })

  it('should, when an edit targets another guard than the one holding the rules in force, throw the not-supported error', () => {
    const edit = { rulesInForce: rules, guardAddress: faker.finance.ethereumAddress() }

    expect(() => buildAllowlistSetup(input({ edit }))).toThrow(GUARD_NOT_SUPPORTED_ERROR)
  })

  it.each([
    ['a first setup', { guardState: { status: 'none' as const } }],
    ['an edit', { edit: { rulesInForce: rules, guardAddress: INSTALLED_GUARD } }],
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
