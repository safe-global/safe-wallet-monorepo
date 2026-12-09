import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
  getPolicyGuardDelay,
  isPolicyGuard,
  isPolicyGuardOnChain,
  hasPolicyGuardOnChain,
  isSafeVersionSupported,
} from '../policyEngineDeployments'
import type * as PolicyEngineDeployments from '../policyEngineDeployments'

const INDEXED_CHAIN_IDS = ['1', '137', '11155111']

const GUARD_0 = '0x35dbd75dA862777224Ce2F56403377889fc848ce'
const GUARD_60 = '0xf72B9e66c1d76B30D1bAc9d06254125467DAD488'
const GUARD_300 = '0x670AD3afc0D4349070C5047B1Ac127BFa1Ee961B'
const GUARD_600 = '0x7768b510C8550E35DB85410842F9C85A8C88d97c'
const GUARD_86400 = '0x6A268B120F2A59aD8FbBcB640BA400Fc6b586C36'

describe('policyEngineDeployments', () => {
  it.each(INDEXED_CHAIN_IDS)(
    'should return the audited one-minute policy guard, when the app is not built for production and the chain is %s',
    (chainId) => {
      expect(getPolicyGuardAddress(chainId)).toBe(GUARD_60)
    },
  )

  it.each(INDEXED_CHAIN_IDS)('returns the audited policies on chain %s', (chainId) => {
    expect(getPolicyEngineAddress(chainId, 'ERC20ApprovePolicy')).toBe('0x20d33a6d0Ce3b95Bd857e47646c0e09bC817D1dE')
    expect(getPolicyEngineAddress(chainId, 'ERC20TransferPolicy')).toBe('0x53B8Cf91c70dCE1C0F3D60d579440f4d60C62587')
    expect(getPolicyEngineAddress(chainId, 'NativeTransferPolicy')).toBe('0x55aAC129395C283a30e8C93Dcd223141205cABdC')
    expect(getPolicyEngineAddress(chainId, 'AllowPolicy')).toBe('0xcDa5e8740EaBe7E3717E80dff69c96B4fFA2E2b4')
    expect(getPolicyEngineAddress(chainId, 'DenyPolicy')).toBe('0x40471856aF08eAa7f63d01897F2E104091D57ea0')
    expect(getPolicyEngineAddress(chainId, 'MultiSendPolicy')).toBe('0x5A310123A9A387e82068E76A0d81A231Ee17Be98')
  })

  it.each(INDEXED_CHAIN_IDS)('returns the installed guard as the SafePolicyGuard contract on chain %s', (chainId) => {
    expect(getPolicyEngineAddress(chainId, 'SafePolicyGuard')).toBe(GUARD_60)
  })

  it.each(['100', '84532', '999999'])('returns undefined on chain %s, which has no deployment', (chainId) => {
    expect(getPolicyGuardAddress(chainId)).toBeUndefined()
    expect(getPolicyEngineAddress(chainId, 'ERC20TransferPolicy')).toBeUndefined()
    expect(getPolicyEngineAddress(chainId, 'NativeTransferPolicy')).toBeUndefined()
  })
})

describe('isPolicyGuardOnChain', () => {
  it('accepts the guard of any delay deployed on the chain, in any casing', () => {
    expect(isPolicyGuardOnChain('11155111', GUARD_600)).toBe(true)
    expect(isPolicyGuardOnChain('11155111', GUARD_300.toLowerCase())).toBe(true)
  })

  it('rejects a guard on a chain it is not deployed on', () => {
    expect(isPolicyGuardOnChain('100', GUARD_600)).toBe(false)
  })

  it('rejects a pre-audit guard', () => {
    expect(isPolicyGuardOnChain('11155111', '0xC83bC185770ac0Da8A970f35695064eEe62e236c')).toBe(false)
  })

  it('rejects other addresses and missing ones', () => {
    expect(isPolicyGuardOnChain('11155111', '0x0000000000000000000000000000000000000001')).toBe(false)
    expect(isPolicyGuardOnChain('11155111', undefined)).toBe(false)
    expect(isPolicyGuardOnChain('11155111', null)).toBe(false)
  })

  it('has a guard on chains with any deployment only', () => {
    expect(hasPolicyGuardOnChain('1')).toBe(true)
    expect(hasPolicyGuardOnChain('999999')).toBe(false)
  })
})

describe('the policy guard of the configured delay', () => {
  const loadWithDelay = (delay: string, mockDeployments?: () => void): typeof PolicyEngineDeployments => {
    process.env.NEXT_PUBLIC_POLICY_GUARD_DELAY_SECONDS = delay
    let deployments: typeof PolicyEngineDeployments | undefined
    jest.isolateModules(() => {
      mockDeployments?.()
      deployments = require('../policyEngineDeployments')
    })
    delete process.env.NEXT_PUBLIC_POLICY_GUARD_DELAY_SECONDS
    if (!deployments) throw new Error('policyEngineDeployments did not load')
    return deployments
  }

  it('should return the guard of that delay on every indexed chain, when the env sets 600 seconds', () => {
    const { getPolicyGuardAddress: guardOf } = loadWithDelay('600')

    expect(guardOf('1')).toBe(GUARD_600)
    expect(guardOf('11155111')).toBe(GUARD_600)
  })

  it('should return no policy guard, when the env sets a delay no deployed guard has', () => {
    expect(loadWithDelay('180').getPolicyGuardAddress('11155111')).toBeUndefined()
  })

  it('should fall back to the one-minute guard, when the env sets something that is not a number', () => {
    expect(loadWithDelay('soon').getPolicyGuardAddress('11155111')).toBe(GUARD_60)
  })

  it('should return no policy guard, when two guards on the chain share the configured delay', () => {
    const guardWithExpiry = (address: string, expiry: string) => ({
      networkAddresses: { '11155111': address },
      constructorArgs: { delay: '600', expiry },
    })
    const { getPolicyGuardAddress: guardOf, isPolicyGuardOnChain: isGuard } = loadWithDelay('600', () => {
      jest.doMock('@safe-global/safe-modules-deployments', () => ({
        getSafePolicyGuardDeployments: () => [guardWithExpiry(GUARD_600, '300'), guardWithExpiry(GUARD_300, '604800')],
      }))
    })

    expect(guardOf('11155111')).toBeUndefined()
    expect(isGuard('11155111', GUARD_600)).toBe(true)
  })
})

describe('isPolicyGuard', () => {
  it.each([
    [GUARD_0, true],
    [GUARD_300, true],
    [GUARD_60.toLowerCase(), true],
    [GUARD_86400, true],
    ['0x2d4527fD0E79ca1e533E3C7BBEF7e0668b700aED', false],
    ['0x1111111111111111111111111111111111111111', false],
    ['', false],
    [null, false],
    [undefined, false],
  ])('%s → %s', (address, expected) => {
    expect(isPolicyGuard(address)).toBe(expected)
  })
})

describe('getPolicyGuardDelay', () => {
  it.each([
    [GUARD_0, 0],
    [GUARD_600.toLowerCase(), 600],
    [GUARD_86400, 86400],
  ])('should return the delay of the guard deployed at %s on Sepolia', (address, delay) => {
    expect(getPolicyGuardDelay('11155111', address)).toBe(delay)
  })

  it('should return undefined, when the guard is not deployed on the chain', () => {
    expect(getPolicyGuardDelay('100', GUARD_600)).toBeUndefined()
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
