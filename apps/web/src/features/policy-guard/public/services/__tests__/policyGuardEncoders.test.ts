import { Safe__factory } from '@safe-global/utils/types/contracts/factories/@safe-global/safe-deployments/dist/assets/v1.5.0/Safe__factory'
import { getAddress, id, Interface, keccak256 } from 'ethers'
import { faker } from '@faker-js/faker'
import { OperationType } from '@safe-global/types-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { PolicyConfiguration } from '../../types'
import {
  createApplyConfigurationTx,
  createFirstSetupTxs,
  createRemoveGuardTxs,
  createInvalidateRootTx,
  createRequestConfigurationTx,
  createRequestConfigurationTxs,
  createSetFallbackHandlerTx,
  createSetGuardTx,
  createSetModuleGuardTx,
  describeSetupCall,
  getAppliedRoot,
  getCallConfigurations,
  getConfigurationRoot,
  getInstalledGuard,
  getInvalidatedRoot,
  getRequestedRoot,
  getRequestedRoots,
  hasPolicyGuardCall,
  isInvalidatedRootMismatch,
  isPolicySetupOnly,
  isRequestedRootMismatch,
} from '../policyGuardEncoders'
import { getPolicyGuardAddress } from '../policyEngineDeployments'
import { getPolicyGuardsOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'

const TUPLE = 'tuple(address target, bytes4 selector, uint8 operation, address policy, bytes data)'
const guardIface = new Interface([
  `function configureImmediately(${TUPLE}[] configurations)`,
  'function requestConfiguration(bytes32 configureRoot)',
  `function applyConfiguration(${TUPLE}[] configurations)`,
  'function invalidateRoot(bytes32 configureRoot)',
])
const safeIface = new Interface([
  'function setGuard(address)',
  'function setModuleGuard(address)',
  'function setFallbackHandler(address)',
])

const safeAddress = getAddress(faker.finance.ethereumAddress())
const guardAddress = getAddress(faker.finance.ethereumAddress())
const configurations: PolicyConfiguration[] = [
  {
    target: faker.finance.ethereumAddress(),
    selector: '0xa9059cbb',
    operation: OperationType.Call,
    policy: faker.finance.ethereumAddress(),
    data: '0x1234',
  },
]

describe('createFirstSetupTxs', () => {
  it('configures before setting either guard slot', () => {
    const txs = createFirstSetupTxs({ safeAddress, guardAddress, configurations })

    expect(txs.map((tx) => tx.to)).toEqual([guardAddress, safeAddress, safeAddress])
    expect(guardIface.parseTransaction({ data: txs[0].data })?.name).toBe('configureImmediately')
    expect(safeIface.parseTransaction({ data: txs[1].data })?.name).toBe('setGuard')
    expect(safeIface.parseTransaction({ data: txs[1].data })?.args[0]).toBe(guardAddress)
    expect(safeIface.parseTransaction({ data: txs[2].data })?.name).toBe('setModuleGuard')
    expect(safeIface.parseTransaction({ data: txs[2].data })?.args[0]).toBe(guardAddress)
    expect(txs.every((tx) => tx.value === '0')).toBe(true)
  })

  it('should set the fallback handler last, when one is given', () => {
    const handler = getAddress(faker.finance.ethereumAddress())

    const txs = createFirstSetupTxs({ safeAddress, guardAddress, configurations, fallbackHandler: handler })

    expect(txs.map((tx) => tx.to)).toEqual([guardAddress, safeAddress, safeAddress, safeAddress])
    expect(safeIface.parseTransaction({ data: txs[3].data })?.name).toBe('setFallbackHandler')
    expect(safeIface.parseTransaction({ data: txs[3].data })?.args[0]).toBe(handler)
  })

  it('round-trips the configurations', () => {
    const [configure] = createFirstSetupTxs({ safeAddress, guardAddress, configurations })
    const [decoded] = guardIface.decodeFunctionData('configureImmediately', configure.data)
    expect(decoded[0].selector).toBe('0xa9059cbb')
    expect(Number(decoded[0].operation)).toBe(OperationType.Call)
    expect(decoded[0].data).toBe('0x1234')
  })
})

describe('createSetGuardTx / createSetModuleGuardTx', () => {
  it('target the Safe with the guard address', () => {
    const guardTx = createSetGuardTx(safeAddress, guardAddress)
    const moduleTx = createSetModuleGuardTx(safeAddress, guardAddress)
    expect([guardTx.to, moduleTx.to]).toEqual([safeAddress, safeAddress])
    expect(safeIface.parseTransaction({ data: guardTx.data })?.name).toBe('setGuard')
    expect(safeIface.parseTransaction({ data: moduleTx.data })?.name).toBe('setModuleGuard')
    expect(safeIface.parseTransaction({ data: moduleTx.data })?.args[0]).toBe(guardAddress)
  })
})

describe('createSetFallbackHandlerTx', () => {
  it('should call setFallbackHandler on the Safe with the handler, when the handler is changed', () => {
    const handler = getAddress(faker.finance.ethereumAddress())

    const tx = createSetFallbackHandlerTx(safeAddress, handler)

    expect(tx.to).toBe(safeAddress)
    expect(tx.value).toBe('0')
    expect(tx.data.slice(0, 10)).toBe(id('setFallbackHandler(address)').slice(0, 10))
    expect(safeIface.parseTransaction({ data: tx.data })?.args[0]).toBe(handler)
  })
})

describe('createRemoveGuardTxs', () => {
  it('should set both guard slots of the Safe to the zero address and the fallback handler back, when the guard comes off', () => {
    const fallbackHandler = getAddress(faker.finance.ethereumAddress())

    const txs = createRemoveGuardTxs(safeAddress, fallbackHandler)

    expect(txs.map((tx) => tx.to)).toEqual([safeAddress, safeAddress, safeAddress])
    expect(txs.map((tx) => safeIface.parseTransaction({ data: tx.data })?.name)).toEqual([
      'setGuard',
      'setModuleGuard',
      'setFallbackHandler',
    ])
    expect(txs.map((tx) => safeIface.parseTransaction({ data: tx.data })?.args[0])).toEqual([
      ZERO_ADDRESS,
      ZERO_ADDRESS,
      fallbackHandler,
    ])
  })
})

describe('createRequestConfigurationTx', () => {
  it('passes the root through to the guard', () => {
    const root = `0x${'ab'.repeat(32)}`
    const tx = createRequestConfigurationTx(guardAddress, root)
    expect(tx.to).toBe(guardAddress)
    expect(guardIface.decodeFunctionData('requestConfiguration', tx.data)[0]).toBe(root)
  })
})

describe('createRequestConfigurationTxs', () => {
  const guard = getAddress(faker.finance.ethereumAddress())
  const roots = [id(faker.string.uuid()), id(faker.string.uuid())]

  it('should, when the guard holds none of the roots, only request them', () => {
    expect(createRequestConfigurationTxs(guard, roots)).toEqual(
      roots.map((root) => createRequestConfigurationTx(guard, root)),
    )
  })

  it('should, when the guard still holds a root, withdraw it before the requests', () => {
    expect(createRequestConfigurationTxs(guard, roots, [roots[1].toUpperCase().replace('0X', '0x')])).toEqual([
      createInvalidateRootTx(guard, roots[1]),
      ...roots.map((root) => createRequestConfigurationTx(guard, root)),
    ])
  })
})

describe('createInvalidateRootTx', () => {
  it('should, when a root is withdrawn, call invalidateRoot on the guard with it', () => {
    const guard = getAddress(faker.finance.ethereumAddress())
    const root = id(faker.string.uuid())
    const tx = createInvalidateRootTx(guard, root)

    expect(tx).toEqual({ to: guard, value: '0', data: guardIface.encodeFunctionData('invalidateRoot', [root]) })
    expect(describeSetupCall(tx)).toEqual({ method: 'invalidateRoot', target: 'guard' })
    expect(getCallConfigurations(tx)).toBeUndefined()
  })
})

describe('createApplyConfigurationTx', () => {
  it('sends the full configuration array, not the root', () => {
    const tx = createApplyConfigurationTx(guardAddress, configurations)
    expect(tx.to).toBe(guardAddress)
    expect(guardIface.parseTransaction({ data: tx.data })?.name).toBe('applyConfiguration')
  })
})

describe('getConfigurationRoot', () => {
  it('is stable for equal input and changes with the input', () => {
    const root = getConfigurationRoot(configurations)
    expect(root).toMatch(/^0x[0-9a-f]{64}$/)
    expect(getConfigurationRoot([...configurations])).toBe(root)
    expect(getConfigurationRoot([{ ...configurations[0], data: '0x' }])).not.toBe(root)
  })
})

describe('selectors', () => {
  const CONFIGURATION = '(address,bytes4,uint8,address,bytes)'
  const selectorOf = (signature: string) => id(signature).slice(0, 10)

  it('match the canonical SafePolicyGuard and Safe signatures', () => {
    const [configure, setGuard, setModuleGuard] = createFirstSetupTxs({ safeAddress, guardAddress, configurations })

    expect(configure.data.slice(0, 10)).toBe(selectorOf(`configureImmediately(${CONFIGURATION}[])`))
    expect(setGuard.data.slice(0, 10)).toBe(selectorOf('setGuard(address)'))
    expect(setModuleGuard.data.slice(0, 10)).toBe(selectorOf('setModuleGuard(address)'))
    expect(createRequestConfigurationTx(guardAddress, `0x${'00'.repeat(32)}`).data.slice(0, 10)).toBe(
      selectorOf('requestConfiguration(bytes32)'),
    )
    expect(createApplyConfigurationTx(guardAddress, configurations).data.slice(0, 10)).toBe(
      selectorOf(`applyConfiguration(${CONFIGURATION}[])`),
    )
  })
})

describe('getConfigurationRoot vs applyConfiguration', () => {
  it('hashes exactly the arguments applyConfiguration sends, as the contract recomputes them', () => {
    const { data } = createApplyConfigurationTx(guardAddress, configurations)
    expect(getConfigurationRoot(configurations)).toBe(keccak256(`0x${data.slice(10)}`))
  })
})

describe('describeSetupCall', () => {
  it('names the guard calls without params', () => {
    const [configure] = createFirstSetupTxs({ safeAddress, guardAddress, configurations })
    const request = createRequestConfigurationTx(guardAddress, getConfigurationRoot(configurations))

    expect(describeSetupCall(configure)).toEqual({ method: 'configureImmediately', target: 'guard' })
    expect(describeSetupCall(request)).toEqual({ method: 'requestConfiguration', target: 'guard' })
  })

  it.each([
    ['setGuard', 'guard', createSetGuardTx],
    ['setModuleGuard', 'moduleGuard', createSetModuleGuardTx],
  ] as const)('names %s with the guard it sets', (method, name, create) => {
    expect(describeSetupCall(create(safeAddress, guardAddress))).toEqual({
      method,
      target: 'safe',
      param: { name, value: guardAddress },
    })
  })

  it('should name setFallbackHandler with the handler it sets, when the call changes the fallback handler', () => {
    const handler = getAddress(faker.finance.ethereumAddress())

    expect(describeSetupCall(createSetFallbackHandlerTx(safeAddress, handler))).toEqual({
      method: 'setFallbackHandler',
      target: 'safe',
      param: { name: 'handler', value: handler },
    })
  })

  it('returns undefined for a call it does not know', () => {
    expect(describeSetupCall({ data: '0xa9059cbb' })).toBeUndefined()
    expect(describeSetupCall({ data: '0x' })).toBeUndefined()
    expect(
      describeSetupCall({ data: Safe__factory.createInterface().encodeFunctionData('changeThreshold', [1]) }),
    ).toBeUndefined()
  })

  it('should return nothing, when the calldata of a Safe setter is cut off', () => {
    const { data } = createSetGuardTx(safeAddress, guardAddress)

    expect(describeSetupCall({ data: data.slice(0, 16) })).toBeUndefined()
  })
})

describe('getCallConfigurations', () => {
  const callAndDelegateCall: PolicyConfiguration[] = [
    ...configurations,
    {
      target: faker.finance.ethereumAddress(),
      selector: '0x8d80ff0a',
      operation: OperationType.DelegateCall,
      policy: faker.finance.ethereumAddress(),
      data: '0x',
    },
  ]
  const decoded = callAndDelegateCall.map((configuration) => ({
    ...configuration,
    target: getAddress(configuration.target),
    policy: getAddress(configuration.policy),
  }))

  it('should, when the call configures a Call and a DelegateCall immediately, read both from the calldata', () => {
    const [configure] = createFirstSetupTxs({ safeAddress, guardAddress, configurations: callAndDelegateCall })

    expect(getCallConfigurations(configure)).toEqual(decoded)
  })

  it('should, when the call applies a Call and a DelegateCall, read both from the calldata', () => {
    expect(getCallConfigurations(createApplyConfigurationTx(guardAddress, callAndDelegateCall))).toEqual(decoded)
  })

  it('should return the requested configurations, when they hash to the root of the request', () => {
    const request = createRequestConfigurationTx(guardAddress, getConfigurationRoot(configurations))

    expect(getCallConfigurations(request, configurations)).toBe(configurations)
  })

  it('should return nothing, when the requested configurations do not hash to the root of the request', () => {
    const request = createRequestConfigurationTx(guardAddress, getConfigurationRoot(configurations))

    expect(getCallConfigurations(request, [{ ...configurations[0], data: '0x' }])).toBeUndefined()
    expect(getCallConfigurations(request)).toBeUndefined()
  })

  it('should return nothing, when the requested configurations cannot be hashed', () => {
    const request = createRequestConfigurationTx(guardAddress, getConfigurationRoot(configurations))

    expect(getCallConfigurations(request, [{ ...configurations[0], target: 'not an address' }])).toBeUndefined()
  })

  it('should return nothing, when the call is not a configuring call', () => {
    expect(getCallConfigurations(createSetGuardTx(safeAddress, guardAddress))).toBeUndefined()
    expect(getCallConfigurations({ data: '0x' })).toBeUndefined()
  })

  it('should return nothing, when the calldata of a configuring call is malformed', () => {
    const { data } = createApplyConfigurationTx(guardAddress, configurations)

    expect(getCallConfigurations({ data: data.slice(0, 20) })).toBeUndefined()
  })
})

describe('getRequestedRoot', () => {
  it('should read the root, when the call requests a configuration', () => {
    const root = getConfigurationRoot(configurations)

    expect(getRequestedRoot(createRequestConfigurationTx(guardAddress, root))).toBe(root)
  })

  it('should return nothing, when the call is not a request', () => {
    expect(getRequestedRoot(createApplyConfigurationTx(guardAddress, configurations))).toBeUndefined()
    expect(getRequestedRoot(createInvalidateRootTx(guardAddress, getConfigurationRoot(configurations)))).toBeUndefined()
    expect(getRequestedRoot({ data: '0x' })).toBeUndefined()
  })

  it('should return nothing, when the calldata of a request is cut off', () => {
    const { data } = createRequestConfigurationTx(guardAddress, getConfigurationRoot(configurations))

    expect(getRequestedRoot({ data: data.slice(0, 20) })).toBeUndefined()
  })
})

describe('hasPolicyGuardCall', () => {
  const SEPOLIA = '11155111'
  const policyGuard = getPolicyGuardAddress(SEPOLIA) ?? ''

  it('returns true when one call of the batch is a call to a known guard', () => {
    const calls = [createSetGuardTx(safeAddress, policyGuard), createApplyConfigurationTx(policyGuard, configurations)]

    expect(hasPolicyGuardCall(SEPOLIA, calls)).toBe(true)
  })

  it('returns false when the called contract is not a known guard', () => {
    const calls = [createApplyConfigurationTx(guardAddress, configurations)]

    expect(hasPolicyGuardCall(SEPOLIA, calls)).toBe(false)
  })

  it('returns false when a known guard is the target of a delegate call', () => {
    const call = createApplyConfigurationTx(policyGuard, configurations)

    expect(hasPolicyGuardCall(SEPOLIA, [{ ...call, operation: OperationType.DelegateCall }])).toBe(false)
  })

  it('returns false when the guard address is known on another chain only', () => {
    const calls = [createApplyConfigurationTx(policyGuard, configurations)]

    expect(hasPolicyGuardCall('84532', calls)).toBe(false)
  })
})

describe('getRequestedRoots', () => {
  const SEPOLIA = '11155111'
  const policyGuard = getPolicyGuardAddress(SEPOLIA) ?? ''
  const root = getConfigurationRoot(configurations)

  it('returns the root once when the batch withdraws it and requests it again', () => {
    const calls = createRequestConfigurationTxs(policyGuard, [root], [root])

    expect(getRequestedRoots(SEPOLIA, calls)).toEqual([root])
  })

  it('returns every requested root in call order', () => {
    const otherRoot = keccak256('0x01')
    const calls = createRequestConfigurationTxs(policyGuard, [root, otherRoot])

    expect(getRequestedRoots(SEPOLIA, calls)).toEqual([root, otherRoot])
  })

  it('returns no root when the request goes to a contract that is not a known guard', () => {
    const calls = [createRequestConfigurationTx(guardAddress, root)]

    expect(getRequestedRoots(SEPOLIA, calls)).toEqual([])
  })

  it('returns no root when the guard call applies a configuration', () => {
    const calls = [createApplyConfigurationTx(policyGuard, configurations)]

    expect(getRequestedRoots(SEPOLIA, calls)).toEqual([])
  })
})

describe('getInvalidatedRoot', () => {
  it('should read the root, when the call invalidates a root', () => {
    const root = getConfigurationRoot(configurations)

    expect(getInvalidatedRoot(createInvalidateRootTx(guardAddress, root))).toBe(root)
  })

  it('should return nothing, when the call requests the root instead', () => {
    const root = getConfigurationRoot(configurations)

    expect(getInvalidatedRoot(createRequestConfigurationTx(guardAddress, root))).toBeUndefined()
  })

  it('should return nothing, when the calldata of the call is cut off', () => {
    const { data } = createInvalidateRootTx(guardAddress, getConfigurationRoot(configurations))

    expect(getInvalidatedRoot({ data: data.slice(0, 20) })).toBeUndefined()
  })
})

describe('getAppliedRoot', () => {
  it('should hash the applied configurations to their root, when the call applies a configuration', () => {
    const root = getAppliedRoot(createApplyConfigurationTx(guardAddress, configurations))

    expect(root).toBe(getConfigurationRoot(configurations))
    expect(root).toMatch(/^0x[0-9a-f]{64}$/)
  })

  it('should return nothing, when the call requests or invalidates the root instead of applying it', () => {
    const root = getConfigurationRoot(configurations)

    expect(getAppliedRoot(createRequestConfigurationTx(guardAddress, root))).toBeUndefined()
    expect(getAppliedRoot(createInvalidateRootTx(guardAddress, root))).toBeUndefined()
  })

  it('should return nothing, when the call configures the same rules immediately', () => {
    const [configure] = createFirstSetupTxs({ safeAddress, guardAddress, configurations })

    expect(getAppliedRoot(configure)).toBeUndefined()
  })

  it('should return nothing, when the call is not a call of the guard', () => {
    expect(getAppliedRoot(createSetGuardTx(safeAddress, guardAddress))).toBeUndefined()
    expect(getAppliedRoot({ data: '0x' })).toBeUndefined()
  })

  it('should return nothing, when the calldata of the apply is cut off', () => {
    const { data } = createApplyConfigurationTx(guardAddress, configurations)

    expect(getAppliedRoot({ data: data.slice(0, 20) })).toBeUndefined()
  })
})

describe('isInvalidatedRootMismatch', () => {
  const SEPOLIA = '11155111'
  const policyGuard = getPolicyGuardAddress(SEPOLIA) ?? ''

  it('should find no mismatch, when the configuration hashes to the root the cancel withdraws from our guard', () => {
    const calls = [createInvalidateRootTx(policyGuard, getConfigurationRoot(configurations))]

    expect(isInvalidatedRootMismatch(SEPOLIA, calls, configurations)).toBe(false)
  })

  it('should find a mismatch, when the configuration hashes to another root than the one the cancel withdraws', () => {
    const other: PolicyConfiguration[] = [{ ...configurations[0], target: safeAddress, data: '0x' }]
    const calls = [createInvalidateRootTx(policyGuard, getConfigurationRoot(other))]

    expect(isInvalidatedRootMismatch(SEPOLIA, calls, configurations)).toBe(true)
  })

  it('should find a mismatch, when the root is requested and not withdrawn', () => {
    const calls = [createRequestConfigurationTx(policyGuard, getConfigurationRoot(configurations))]

    expect(isInvalidatedRootMismatch(SEPOLIA, calls, configurations)).toBe(true)
  })

  it('should find a mismatch, when only a contract that is not our guard withdraws the root', () => {
    const calls = [createInvalidateRootTx(guardAddress, getConfigurationRoot(configurations))]

    expect(isInvalidatedRootMismatch(SEPOLIA, calls, configurations)).toBe(true)
  })
})

describe('isRequestedRootMismatch', () => {
  const SEPOLIA = '11155111'
  const policyGuard = getPolicyGuardAddress(SEPOLIA) ?? ''

  it('should find no mismatch, when the configuration hashes to the root the batch withdraws and requests again from our guard', () => {
    const root = getConfigurationRoot(configurations)
    const calls = createRequestConfigurationTxs(policyGuard, [root], [root])

    expect(isRequestedRootMismatch(SEPOLIA, calls, configurations)).toBe(false)
  })

  it('should find a mismatch, when the configuration hashes to no root the transaction requests', () => {
    const calls = [createRequestConfigurationTx(policyGuard, getConfigurationRoot(configurations))]
    const served = [{ ...configurations[0], target: faker.finance.ethereumAddress() }]

    expect(isRequestedRootMismatch(SEPOLIA, calls, served)).toBe(true)
  })

  it('should find a mismatch, when the transaction requests nothing', () => {
    const calls = [createApplyConfigurationTx(policyGuard, configurations)]

    expect(isRequestedRootMismatch(SEPOLIA, calls, configurations)).toBe(true)
  })

  it('should find a mismatch, when only a contract that is not our guard requests the root', () => {
    const calls = [createRequestConfigurationTx(guardAddress, getConfigurationRoot(configurations))]

    expect(isRequestedRootMismatch(SEPOLIA, calls, configurations)).toBe(true)
  })

  it('should find a mismatch, when our guard is asked for the root by a delegate call', () => {
    const request = createRequestConfigurationTx(policyGuard, getConfigurationRoot(configurations))

    expect(
      isRequestedRootMismatch(SEPOLIA, [{ ...request, operation: OperationType.DelegateCall }], configurations),
    ).toBe(true)
  })
})

describe('isPolicySetupOnly', () => {
  const SEPOLIA = '11155111'
  const policyGuard = getPolicyGuardAddress(SEPOLIA) ?? ''
  const firstSetup = createFirstSetupTxs({ safeAddress, guardAddress: policyGuard, configurations })

  it('returns true when every call configures the guard or sets it on the Safe', () => {
    expect(isPolicySetupOnly(SEPOLIA, safeAddress, firstSetup)).toBe(true)
  })

  it('returns false when the batch also calls another contract', () => {
    const transfer = { to: getAddress(faker.finance.ethereumAddress()), value: '0', data: '0xa9059cbb' }

    expect(isPolicySetupOnly(SEPOLIA, safeAddress, [...firstSetup, transfer])).toBe(false)
  })

  it('returns false when the batch also calls another function of the Safe', () => {
    const addOwner = { to: safeAddress, value: '0', data: id('addOwnerWithThreshold(address,uint256)').slice(0, 10) }

    expect(isPolicySetupOnly(SEPOLIA, safeAddress, [...firstSetup, addOwner])).toBe(false)
  })

  it('returns false when a setter goes to another Safe', () => {
    const otherSafe = getAddress(faker.finance.ethereumAddress())

    expect(isPolicySetupOnly(SEPOLIA, safeAddress, [...firstSetup, createSetGuardTx(otherSafe, policyGuard)])).toBe(
      false,
    )
  })

  it('returns false when a call to the guard is not one of its configuration functions', () => {
    const otherGuardCall = { to: policyGuard, value: '0', data: id('DELAY()').slice(0, 10) }

    expect(isPolicySetupOnly(SEPOLIA, safeAddress, [otherGuardCall])).toBe(false)
  })

  it('returns false when a call to the guard sends value', () => {
    const [configure, ...setters] = firstSetup

    expect(isPolicySetupOnly(SEPOLIA, safeAddress, [{ ...configure, value: '1' }, ...setters])).toBe(false)
  })

  it.each([
    ['setGuard', createSetGuardTx],
    ['setModuleGuard', createSetModuleGuardTx],
  ])('returns false when %s installs a guard that is not a known policy guard', (_, createSetter) => {
    const otherGuard = getAddress(faker.finance.ethereumAddress())
    const [configure] = firstSetup

    expect(isPolicySetupOnly(SEPOLIA, safeAddress, [configure, createSetter(safeAddress, otherGuard)])).toBe(false)
  })

  it('returns true when the setters take the guard off and set a fallback handler back', () => {
    const fallbackHandler = getAddress(faker.finance.ethereumAddress())

    expect(isPolicySetupOnly(SEPOLIA, safeAddress, createRemoveGuardTxs(safeAddress, fallbackHandler))).toBe(true)
  })
})

describe('getInstalledGuard', () => {
  const SEPOLIA = '11155111'
  const guardWithDelay = (seconds: number) =>
    getPolicyGuardsOnChain(SEPOLIA).find(({ delay }) => delay === seconds)?.address ?? ''
  const DELAY_1MIN = guardWithDelay(60)
  const DELAY_24H = guardWithDelay(86_400)

  it.each([
    ['1 minute', DELAY_1MIN],
    ['24 hours', DELAY_24H],
  ])('returns the guard with a delay of %s when the setup installs that one', (_, guard) => {
    const setup = createFirstSetupTxs({ safeAddress, guardAddress: guard, configurations })

    expect(getInstalledGuard(SEPOLIA, safeAddress, setup)).toBe(guard)
  })

  it('returns nothing when the calls set no guard', () => {
    const request = createRequestConfigurationTx(DELAY_24H, getConfigurationRoot(configurations))

    expect(getInstalledGuard(SEPOLIA, safeAddress, [request])).toBeUndefined()
  })

  it('returns nothing when the two setters install different guards', () => {
    const calls = [createSetGuardTx(safeAddress, DELAY_24H), createSetModuleGuardTx(safeAddress, DELAY_1MIN)]

    expect(getInstalledGuard(SEPOLIA, safeAddress, calls)).toBeUndefined()
  })

  it('returns nothing when a later call takes the guard off again', () => {
    const setup = createFirstSetupTxs({ safeAddress, guardAddress: DELAY_24H, configurations })

    expect(
      getInstalledGuard(SEPOLIA, safeAddress, [...setup, createSetGuardTx(safeAddress, ZERO_ADDRESS)]),
    ).toBeUndefined()
  })

  it('returns nothing when the guard is not a known policy guard', () => {
    const calls = [createSetGuardTx(safeAddress, guardAddress), createSetModuleGuardTx(safeAddress, guardAddress)]

    expect(getInstalledGuard(SEPOLIA, safeAddress, calls)).toBeUndefined()
  })

  it.each([
    ['transaction', createSetGuardTx],
    ['module', createSetModuleGuardTx],
  ])('returns nothing when the calls fill only the %s guard slot', (_, createSetterTx) => {
    expect(getInstalledGuard(SEPOLIA, safeAddress, [createSetterTx(safeAddress, DELAY_24H)])).toBeUndefined()
  })

  it('returns nothing when a setter is a delegate call', () => {
    const setGuard = { ...createSetGuardTx(safeAddress, DELAY_24H), operation: OperationType.DelegateCall }

    expect(
      getInstalledGuard(SEPOLIA, safeAddress, [setGuard, createSetModuleGuardTx(safeAddress, DELAY_24H)]),
    ).toBeUndefined()
  })

  it('returns nothing when the batch also does something else', () => {
    const setup = createFirstSetupTxs({ safeAddress, guardAddress: DELAY_24H, configurations })
    const otherCall = { to: getAddress(faker.finance.ethereumAddress()), value: '0', data: '0x' }

    expect(getInstalledGuard(SEPOLIA, safeAddress, [...setup, otherCall])).toBeUndefined()
  })

  it('returns nothing when the setters go to another Safe', () => {
    const otherSafe = getAddress(faker.finance.ethereumAddress())

    const calls = [createSetGuardTx(otherSafe, DELAY_24H), createSetModuleGuardTx(otherSafe, DELAY_24H)]

    expect(getInstalledGuard(SEPOLIA, safeAddress, calls)).toBeUndefined()
  })
})
