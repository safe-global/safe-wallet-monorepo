import { faker } from '@faker-js/faker'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
  getPolicyGuardDelay,
  hasPolicyGuardOnChain,
  isSafeVersionSupported,
} from '../policyEngineDeployments'
import type * as PolicyEngineDeployments from '../policyEngineDeployments'

const CHAINS_WITH_POLICY_ENGINE = ['1', '10', '56', '100', '137', '143', '4663', '8453', '42161', '11155111']

const POLICY_GUARD_DELAY_0_EXPIRY_7D = '0x35dbd75dA862777224Ce2F56403377889fc848ce'
const POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN = '0xf72B9e66c1d76B30D1bAc9d06254125467DAD488'
const POLICY_GUARD_DELAY_10MIN_EXPIRY_7D = '0x7768b510C8550E35DB85410842F9C85A8C88d97c'
const POLICY_GUARD_DELAY_1D_EXPIRY_7D = '0x6A268B120F2A59aD8FbBcB640BA400Fc6b586C36'

describe('policyEngineDeployments', () => {
  it.each(CHAINS_WITH_POLICY_ENGINE)(
    'should return the audited one-minute policy guard, when the app is not built for production and the chain is %s',
    (chainId) => {
      expect(getPolicyGuardAddress(chainId)).toBe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    },
  )

  it.each(CHAINS_WITH_POLICY_ENGINE)('returns the audited policies on chain %s', (chainId) => {
    expect(getPolicyEngineAddress(chainId, 'ERC20ApprovePolicy')).toBe('0x20d33a6d0Ce3b95Bd857e47646c0e09bC817D1dE')
    expect(getPolicyEngineAddress(chainId, 'ERC20TransferPolicy')).toBe('0x53B8Cf91c70dCE1C0F3D60d579440f4d60C62587')
    expect(getPolicyEngineAddress(chainId, 'NativeTransferPolicy')).toBe('0x55aAC129395C283a30e8C93Dcd223141205cABdC')
    expect(getPolicyEngineAddress(chainId, 'AllowPolicy')).toBe('0xcDa5e8740EaBe7E3717E80dff69c96B4fFA2E2b4')
    expect(getPolicyEngineAddress(chainId, 'DenyPolicy')).toBe('0x40471856aF08eAa7f63d01897F2E104091D57ea0')
    expect(getPolicyEngineAddress(chainId, 'MultiSendPolicy')).toBe('0x5A310123A9A387e82068E76A0d81A231Ee17Be98')
  })

  it.each(CHAINS_WITH_POLICY_ENGINE)(
    'returns the installed guard as the SafePolicyGuard contract on chain %s',
    (chainId) => {
      expect(getPolicyEngineAddress(chainId, 'SafePolicyGuard')).toBe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    },
  )

  it.each(['84532', '999999'])('returns undefined on chain %s, which has no deployment', (chainId) => {
    expect(getPolicyGuardAddress(chainId)).toBeUndefined()
    expect(getPolicyEngineAddress(chainId, 'ERC20TransferPolicy')).toBeUndefined()
    expect(getPolicyEngineAddress(chainId, 'NativeTransferPolicy')).toBeUndefined()
  })
})

describe('hasPolicyGuardOnChain', () => {
  it('has a guard on chains with any deployment only', () => {
    expect(hasPolicyGuardOnChain('1')).toBe(true)
    expect(hasPolicyGuardOnChain('999999')).toBe(false)
  })
})

describe('the policy guard of the configured delay', () => {
  const loadWithDelay = async (
    delay: string,
    mockDeployments?: () => void,
  ): Promise<typeof PolicyEngineDeployments> => {
    process.env.NEXT_PUBLIC_POLICY_GUARD_DELAY_SECONDS = delay
    vi.resetModules()
    mockDeployments?.()
    const deployments = await import('../policyEngineDeployments')
    delete process.env.NEXT_PUBLIC_POLICY_GUARD_DELAY_SECONDS
    return deployments
  }

  it.each(CHAINS_WITH_POLICY_ENGINE)(
    'should return the ten-minute guard on chain %s, when the env sets 600 seconds',
    async (chainId) => {
      expect((await loadWithDelay('600')).getPolicyGuardAddress(chainId)).toBe(POLICY_GUARD_DELAY_10MIN_EXPIRY_7D)
    },
  )

  it('should return no policy guard, when the env sets a delay no deployed guard has', async () => {
    expect((await loadWithDelay('180')).getPolicyGuardAddress('11155111')).toBeUndefined()
  })

  it.each(CHAINS_WITH_POLICY_ENGINE)(
    'should return the one-day guard on chain %s, when the env sets the production delay of 86400 seconds',
    async (chainId) => {
      expect((await loadWithDelay('86400')).getPolicyGuardAddress(chainId)).toBe(POLICY_GUARD_DELAY_1D_EXPIRY_7D)
    },
  )

  it('should fall back to the one-minute guard, when the env sets something that is not a number', async () => {
    expect((await loadWithDelay('soon')).getPolicyGuardAddress('11155111')).toBe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
  })

  it('should return no policy guard, when two guards on the chain share the configured delay', async () => {
    const SHORT_EXPIRY_GUARD = faker.finance.ethereumAddress()
    const LONG_EXPIRY_GUARD = faker.finance.ethereumAddress()
    const guardWithExpiry = (address: string, expiry: string) => ({
      networkAddresses: { '11155111': address },
      constructorArgs: { delay: '600', expiry },
    })
    const { getPolicyGuardAddress: guardOf, getPolicyGuardDelay: delayOf } = await loadWithDelay('600', () => {
      vi.doMock('@safe-global/safe-modules-deployments', async () => ({
        ...(await vi.importActual('@safe-global/safe-modules-deployments')),
        getSafePolicyGuardDeployments: () => [
          guardWithExpiry(SHORT_EXPIRY_GUARD, '300'),
          guardWithExpiry(LONG_EXPIRY_GUARD, '604800'),
        ],
      }))
    })

    expect(guardOf('11155111')).toBeUndefined()
    expect(delayOf('11155111', SHORT_EXPIRY_GUARD)).toBe(600)
  })
})

describe('getPolicyGuardDelay', () => {
  it.each(CHAINS_WITH_POLICY_ENGINE)(
    'should return 60 seconds for the audited one-minute guard on chain %s',
    (chainId) => {
      expect(getPolicyGuardDelay(chainId, POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN.toLowerCase())).toBe(60)
    },
  )

  it.each([
    [POLICY_GUARD_DELAY_0_EXPIRY_7D, 0],
    [POLICY_GUARD_DELAY_10MIN_EXPIRY_7D.toLowerCase(), 600],
    [POLICY_GUARD_DELAY_1D_EXPIRY_7D, 86400],
  ])('should return the delay of the guard deployed at %s on Sepolia', (address, delay) => {
    expect(getPolicyGuardDelay('11155111', address)).toBe(delay)
  })

  it('should return undefined, when the guard is not deployed on the chain', () => {
    expect(getPolicyGuardDelay('84532', POLICY_GUARD_DELAY_10MIN_EXPIRY_7D)).toBeUndefined()
  })

  it('should return undefined, when the address is not a policy guard or missing', () => {
    expect(getPolicyGuardDelay('11155111', '0x0000000000000000000000000000000000000001')).toBeUndefined()
    expect(getPolicyGuardDelay('11155111', undefined)).toBeUndefined()
  })
})

describe('isSafeVersionSupported', () => {
  it.each([
    ['1.4.1', false],
    ['1.5.0', true],
    ['1.5.0+L2', true],
    ['1.6.0', true],
    ['1.3.0+L2', false],
    ['not-a-version', false],
    ['', false],
    [null, false],
    [undefined, false],
  ])('%s → %s', (version, expected) => {
    expect(isSafeVersionSupported(version)).toBe(expected)
  })
})
