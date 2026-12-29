import { faker } from '@faker-js/faker'
import { isPolicyGuardOnChain } from '../policyGuardDeployments'

const SEPOLIA_CHAIN_ID = '11155111'
const CHAIN_WITHOUT_POLICY_GUARD = '84532'
const CHAINS_WITH_POLICY_ENGINE = ['1', '10', '56', '100', '137', '143', '4663', '8453', '42161', SEPOLIA_CHAIN_ID]

const POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN = '0xf72B9e66c1d76B30D1bAc9d06254125467DAD488'
const POLICY_GUARD_DELAY_5MIN_EXPIRY_7D = '0x670AD3afc0D4349070C5047B1Ac127BFa1Ee961B'
const POLICY_GUARD_DELAY_10MIN_EXPIRY_7D = '0x7768b510C8550E35DB85410842F9C85A8C88d97c'

describe('isPolicyGuardOnChain', () => {
  it('accepts the guard of any delay deployed on the chain, in any casing', () => {
    expect(isPolicyGuardOnChain(SEPOLIA_CHAIN_ID, POLICY_GUARD_DELAY_10MIN_EXPIRY_7D)).toBe(true)
    expect(isPolicyGuardOnChain(SEPOLIA_CHAIN_ID, POLICY_GUARD_DELAY_5MIN_EXPIRY_7D.toLowerCase())).toBe(true)
  })

  it.each(CHAINS_WITH_POLICY_ENGINE)(
    'accepts the audited one-minute guard with a five-minute expiry on chain %s',
    (chainId) => {
      expect(isPolicyGuardOnChain(chainId, POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)).toBe(true)
    },
  )

  it('rejects a guard on a chain it is not deployed on', () => {
    expect(isPolicyGuardOnChain(CHAIN_WITHOUT_POLICY_GUARD, POLICY_GUARD_DELAY_10MIN_EXPIRY_7D)).toBe(false)
  })

  it('rejects other addresses and missing ones', () => {
    expect(isPolicyGuardOnChain(SEPOLIA_CHAIN_ID, faker.finance.ethereumAddress())).toBe(false)
    expect(isPolicyGuardOnChain(SEPOLIA_CHAIN_ID, undefined)).toBe(false)
    expect(isPolicyGuardOnChain(SEPOLIA_CHAIN_ID, null)).toBe(false)
  })
})
