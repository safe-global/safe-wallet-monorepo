import { faker } from '@faker-js/faker'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { resolvePolicyGuardState } from '../resolvePolicyGuardState'

const chainId = '11155111'
const POLICY_GUARD_DELAY_5MIN_EXPIRY_7D = '0x670AD3afc0D4349070C5047B1Ac127BFa1Ee961B'
const POLICY_GUARD_DELAY_10MIN_EXPIRY_7D = '0x7768b510C8550E35DB85410842F9C85A8C88d97c'
const foreign = faker.finance.ethereumAddress()

describe('resolvePolicyGuardState', () => {
  it('none: both slots empty', () => {
    expect(resolvePolicyGuardState({ txGuard: ZERO_ADDRESS, moduleGuard: ZERO_ADDRESS, chainId })).toEqual({
      status: 'none',
    })
  })

  it.each([POLICY_GUARD_DELAY_5MIN_EXPIRY_7D, POLICY_GUARD_DELAY_10MIN_EXPIRY_7D])(
    'known: both slots hold the policy guard %s',
    (guard) => {
      expect(resolvePolicyGuardState({ txGuard: guard, moduleGuard: guard, chainId })).toEqual({
        status: 'known',
        guardAddress: guard,
      })
    },
  )

  it('matches the policy guard regardless of casing', () => {
    expect(
      resolvePolicyGuardState({
        txGuard: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D,
        moduleGuard: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D.toLowerCase(),
        chainId,
      }),
    ).toMatchObject({
      status: 'known',
    })
  })

  it.each([
    ['transaction', ZERO_ADDRESS, POLICY_GUARD_DELAY_10MIN_EXPIRY_7D],
    ['module', POLICY_GUARD_DELAY_10MIN_EXPIRY_7D, ZERO_ADDRESS],
  ] as const)('partial: %s slot missing, with the installed guard', (missingSlot, txGuard, moduleGuard) => {
    expect(resolvePolicyGuardState({ txGuard, moduleGuard, chainId })).toEqual({
      status: 'partial',
      missingSlot,
      guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D,
    })
  })

  it('partial: two different policy guards, with the module slot missing the transaction guard', () => {
    expect(
      resolvePolicyGuardState({
        txGuard: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D,
        moduleGuard: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D,
        chainId,
      }),
    ).toEqual({
      status: 'partial',
      missingSlot: 'module',
      guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D,
    })
  })

  it('unknown: a policy guard that is not deployed on the chain', () => {
    expect(
      resolvePolicyGuardState({
        txGuard: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D,
        moduleGuard: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D,
        chainId: '84532',
      }),
    ).toEqual({
      status: 'unknown',
      foreignGuards: [
        { slot: 'transaction', address: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D },
        { slot: 'module', address: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D },
      ],
    })
  })

  it('unknown: foreign tx guard, empty module slot', () => {
    expect(resolvePolicyGuardState({ txGuard: foreign, moduleGuard: ZERO_ADDRESS, chainId })).toEqual({
      status: 'unknown',
      foreignGuards: [{ slot: 'transaction', address: foreign }],
    })
  })

  it('unknown: foreign guard in both slots lists both', () => {
    const other = faker.finance.ethereumAddress()
    expect(resolvePolicyGuardState({ txGuard: foreign, moduleGuard: other, chainId })).toEqual({
      status: 'unknown',
      foreignGuards: [
        { slot: 'transaction', address: foreign },
        { slot: 'module', address: other },
      ],
    })
  })

  it('a policy guard plus a foreign one is unknown, not partial', () => {
    expect(
      resolvePolicyGuardState({ txGuard: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D, moduleGuard: foreign, chainId }),
    ).toEqual({
      status: 'unknown',
      foreignGuards: [{ slot: 'module', address: foreign }],
    })
  })
})
