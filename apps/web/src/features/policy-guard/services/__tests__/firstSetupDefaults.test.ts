import type * as SafeDeploymentsModule from '@safe-global/safe-deployments'
import { getAddress } from 'ethers'
import { faker } from '@faker-js/faker'
import { getMultiSendCallOnlyDeployments } from '@safe-global/safe-deployments'
import { OperationType } from '@safe-global/types-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { MULTISEND_SIGNATURE_HASH } from '@safe-global/utils/components/tx/ApprovalEditor/utils/approvals'
import { ALLOWLIST_UNAVAILABLE_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '../../public/types'
import {
  getFirstSetupMultiSendCallOnlyAddresses,
  getOfficialMultiSendCallOnlyAddresses,
  withFirstSetupDefaults,
} from '../firstSetupDefaults'

vi.mock('@safe-global/safe-deployments', async () => {
  const actual = await vi.importActual<typeof SafeDeploymentsModule>('@safe-global/safe-deployments')
  return { ...actual, getMultiSendCallOnlyDeployments: vi.fn(actual.getMultiSendCallOnlyDeployments) }
})

const actualSafeDeployments = await vi.importActual<typeof SafeDeploymentsModule>('@safe-global/safe-deployments')

const withoutDeploymentOf = (missing: string) => {
  const { getMultiSendCallOnlyDeployments: actual } = actualSafeDeployments
  vi.mocked(getMultiSendCallOnlyDeployments).mockImplementation((filter) =>
    filter?.version === missing ? undefined : actual(filter),
  )
}

const CHAIN_ID = '11155111'
const SAFE = getAddress(faker.finance.ethereumAddress())
const ALLOW_POLICY = '0xcDa5e8740EaBe7E3717E80dff69c96B4fFA2E2b4'
const DENY_POLICY = '0x40471856aF08eAa7f63d01897F2E104091D57ea0'
const MULTI_SEND_POLICY = '0x5A310123A9A387e82068E76A0d81A231Ee17Be98'
const MULTI_SEND_CALL_ONLY = {
  '1.3.0 canonical': '0x40A2aCCbd92BCA938b02010E17A5b8929b49130D',
  '1.3.0 eip155': '0xA1dabEF33b3B82c7814B6D82A79e50F4AC44102B',
  '1.4.1': '0x9641d764fc13c8B624c04430C7356C1C7C8102e2',
  '1.5.0': '0xA83c336B20401Af773B6219BA5027174338D1836',
}

const transfer: PolicyConfiguration = {
  target: '0x1111111111111111111111111111111111111111',
  selector: '0xa9059cbb',
  operation: OperationType.Call,
  policy: '0x53B8Cf91c70dCE1C0F3D60d579440f4d60C62587',
  data: '0x1234',
}

const multiSendPolicy = (target: string): PolicyConfiguration => ({
  target,
  selector: '0x8d80ff0a',
  operation: OperationType.DelegateCall,
  policy: MULTI_SEND_POLICY,
  data: '0x',
})

const rejectAccess = (policy = ALLOW_POLICY): PolicyConfiguration => ({
  target: SAFE,
  selector: '0x00000000',
  operation: OperationType.Call,
  policy,
  data: '0x',
})

const SETTER_SELECTORS = ['0xe19a9dd9', '0xe068df37', '0xf08a0323']

const setterRule = (selector: string, policy = ZERO_ADDRESS): PolicyConfiguration => ({
  target: SAFE,
  selector,
  operation: OperationType.Call,
  policy,
  data: '0x',
})

const fallback = (operation: OperationType, policy = DENY_POLICY): PolicyConfiguration => ({
  target: ZERO_ADDRESS,
  selector: '0x00000000',
  operation,
  policy,
  data: '0x',
})

describe('getOfficialMultiSendCallOnlyAddresses', () => {
  it.each(['1', '137', '11155111'])(
    'lists every official MultiSendCallOnly once, checksummed, on chain %s',
    (chainId) => {
      const addresses = getOfficialMultiSendCallOnlyAddresses(chainId)

      expect([...addresses].sort()).toEqual(Object.values(MULTI_SEND_CALL_ONLY).sort())
    },
  )

  it('is empty on a chain without a deployment', () => {
    expect(getOfficialMultiSendCallOnlyAddresses('100000000000')).toEqual([])
  })
})

describe('getFirstSetupMultiSendCallOnlyAddresses', () => {
  it.each(['1', '137', '11155111'])('lists only the 1.5.0 MultiSendCallOnly, checksummed, on chain %s', (chainId) => {
    expect(getFirstSetupMultiSendCallOnlyAddresses(chainId)).toEqual([MULTI_SEND_CALL_ONLY['1.5.0']])
  })

  it('is empty on a chain without a 1.5.0 deployment', () => {
    expect(getFirstSetupMultiSendCallOnlyAddresses('100000000000')).toEqual([])
  })
})

describe('withFirstSetupDefaults', () => {
  afterEach(async () => {
    const { getMultiSendCallOnlyDeployments: actual } = await vi.importActual<typeof SafeDeploymentsModule>(
      '@safe-global/safe-deployments',
    )
    vi.mocked(getMultiSendCallOnlyDeployments).mockImplementation(actual)
  })

  it('deletes the setGuard, setModuleGuard and setFallbackHandler rules first, then appends the MultiSendPolicy of the 1.5.0 MultiSendCallOnly, the reject access, and the CALL and DELEGATECALL deny fallbacks', () => {
    const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [transfer])

    expect(installed).toEqual([
      ...SETTER_SELECTORS.map((selector) => setterRule(selector)),
      transfer,
      multiSendPolicy(MULTI_SEND_CALL_ONLY['1.5.0']),
      rejectAccess(),
      fallback(OperationType.Call),
      fallback(OperationType.DelegateCall),
    ])
  })

  it('adds exactly one MultiSendPolicy rule: a DELEGATECALL of multiSend on the 1.5.0 MultiSendCallOnly', () => {
    const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [transfer])

    expect(installed.filter(({ policy }) => policy === MULTI_SEND_POLICY)).toEqual([
      {
        target: MULTI_SEND_CALL_ONLY['1.5.0'],
        selector: MULTISEND_SIGNATURE_HASH,
        operation: OperationType.DelegateCall,
        policy: MULTI_SEND_POLICY,
        data: '0x',
      },
    ])
  })

  it.each(['1.3.0 canonical', '1.3.0 eip155', '1.4.1'] as const)(
    'adds no rule that targets the %s MultiSendCallOnly',
    (version) => {
      const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [transfer])

      expect(installed.filter(({ target }) => target === MULTI_SEND_CALL_ONLY[version])).toEqual([])
    },
  )

  it('throws when the chain has no 1.5.0 MultiSendCallOnly deployment', () => {
    withoutDeploymentOf('1.5.0')

    expect(() => withFirstSetupDefaults(CHAIN_ID, SAFE, [transfer])).toThrow(ALLOWLIST_UNAVAILABLE_ERROR)
  })

  it('should, when it is a first setup, let the Safe call itself with no data through the AllowPolicy, so the signers can reject', () => {
    const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [transfer])

    expect(installed.filter(({ target, selector }) => target === SAFE && selector === '0x00000000')).toEqual([
      { target: SAFE, selector: '0x00000000', operation: OperationType.Call, policy: ALLOW_POLICY, data: '0x' },
    ])
  })

  it.each(SETTER_SELECTORS)(
    'should, when the caller allowed the Safe to call its setter %s, install only the delete of this rule',
    (selector) => {
      const own = setterRule(selector, ALLOW_POLICY)

      const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [transfer, own])

      expect(installed.filter((configuration) => configuration.selector === selector)).toEqual([setterRule(selector)])
    },
  )

  it('should, when the caller already deletes the setter rules, not delete them twice', () => {
    const own = SETTER_SELECTORS.map((selector) => setterRule(selector))

    const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [...own, transfer])

    expect(installed.slice(0, 4)).toEqual([...own, transfer])
    expect(installed.filter(({ selector }) => SETTER_SELECTORS.includes(selector))).toHaveLength(3)
  })

  it('should, when the caller configured the Safe calling itself with no data, install the reject access in its place', () => {
    const own = rejectAccess(DENY_POLICY)

    const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [transfer, own])

    expect(installed.filter(({ target, selector }) => target === SAFE && selector === '0x00000000')).toEqual([
      rejectAccess(),
    ])
  })

  it('should, when the caller configured a fallback that allows, install the two deny fallbacks in its place', () => {
    const own = fallback(OperationType.Call, ALLOW_POLICY)

    const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [transfer, own])

    expect(installed.filter(({ target }) => target === ZERO_ADDRESS)).toEqual([
      fallback(OperationType.Call, DENY_POLICY),
      fallback(OperationType.DelegateCall, DENY_POLICY),
    ])
  })

  it('does not duplicate a MultiSend access the caller already configured', () => {
    const own = { ...multiSendPolicy(MULTI_SEND_CALL_ONLY['1.5.0'].toLowerCase()), policy: ALLOW_POLICY }

    const installed = withFirstSetupDefaults(CHAIN_ID, SAFE, [own])

    const bound = installed.filter(({ selector }) => selector === MULTISEND_SIGNATURE_HASH)
    expect(bound).toEqual([own])
  })

  it('throws when the policies are not deployed on the chain', () => {
    expect(() => withFirstSetupDefaults('84532', SAFE, [transfer])).toThrow(ALLOWLIST_UNAVAILABLE_ERROR)
  })
})
