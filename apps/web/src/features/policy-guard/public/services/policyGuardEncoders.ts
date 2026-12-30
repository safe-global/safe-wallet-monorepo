import { AbiCoder, Interface, keccak256, type Result, type TransactionDescription } from 'ethers'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { Safe__factory } from '@safe-global/utils/types/contracts/factories/@safe-global/safe-deployments/dist/assets/v1.5.0/Safe__factory'
import {
  POLICY_CONFIGURATION_TUPLE,
  POLICY_GUARD_CONFIGURATION_ABI,
} from '@safe-global/utils/services/policy-guard/policyGuardAbi'
import type { PolicyConfiguration, SetupCallDescription } from '../types'
import { isPolicyGuardOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'

const policyGuardInterface = new Interface(POLICY_GUARD_CONFIGURATION_ABI)

const safeInterface = Safe__factory.createInterface()
const SAFE_SETUP_METHODS = ['setGuard', 'setModuleGuard', 'setFallbackHandler']

export const describeSetupCall = ({ data }: Pick<MetaTransactionData, 'data'>): SetupCallDescription | undefined => {
  const selector = data.slice(0, 10)
  const guardFunction = policyGuardInterface.getFunction(selector)
  if (guardFunction) {
    return { method: guardFunction.name, target: 'guard' }
  }

  let safeCall: TransactionDescription | null
  try {
    safeCall = safeInterface.parseTransaction({ data })
  } catch {
    return undefined
  }
  if (!safeCall || !SAFE_SETUP_METHODS.includes(safeCall.name)) {
    return undefined
  }
  return {
    method: safeCall.name,
    target: 'safe',
    param: { name: safeCall.fragment.inputs[0].name, value: String(safeCall.args[0]) },
  }
}

export const createSetGuardTx = (safeAddress: string, guardAddress: string): MetaTransactionData => ({
  to: safeAddress,
  value: '0',
  data: safeInterface.encodeFunctionData('setGuard', [guardAddress]),
})

export const createSetModuleGuardTx = (safeAddress: string, guardAddress: string): MetaTransactionData => ({
  to: safeAddress,
  value: '0',
  data: safeInterface.encodeFunctionData('setModuleGuard', [guardAddress]),
})

export const createSetFallbackHandlerTx = (safeAddress: string, handler: string): MetaTransactionData => ({
  to: safeAddress,
  value: '0',
  data: safeInterface.encodeFunctionData('setFallbackHandler', [handler]),
})

/**
 * Takes the guard off both slots and sets the fallback handler back. A guard in the transaction slot refuses it until
 * a removal is applied.
 */
export const createRemoveGuardTxs = (safeAddress: string, fallbackHandler: string): MetaTransactionData[] => [
  createSetGuardTx(safeAddress, ZERO_ADDRESS),
  createSetModuleGuardTx(safeAddress, ZERO_ADDRESS),
  createSetFallbackHandlerTx(safeAddress, fallbackHandler),
]

// configureImmediately reverts once our guard is in either slot, so it must run before both setters
export const createFirstSetupTxs = ({
  safeAddress,
  guardAddress,
  configurations,
  fallbackHandler,
}: {
  safeAddress: string
  guardAddress: string
  configurations: PolicyConfiguration[]
  /** Set last, when the Safe does not use it yet. */
  fallbackHandler?: string
}): MetaTransactionData[] => [
  {
    to: guardAddress,
    value: '0',
    data: policyGuardInterface.encodeFunctionData('configureImmediately', [configurations]),
  },
  createSetGuardTx(safeAddress, guardAddress),
  createSetModuleGuardTx(safeAddress, guardAddress),
  ...(fallbackHandler ? [createSetFallbackHandlerTx(safeAddress, fallbackHandler)] : []),
]

export const createRequestConfigurationTx = (guardAddress: string, configureRoot: string): MetaTransactionData => ({
  to: guardAddress,
  value: '0',
  data: policyGuardInterface.encodeFunctionData('requestConfiguration', [configureRoot]),
})

/** Withdraws a request that is still on chain, so the same configurations can be requested again. */
export const createInvalidateRootTx = (guardAddress: string, configureRoot: string): MetaTransactionData => ({
  to: guardAddress,
  value: '0',
  data: policyGuardInterface.encodeFunctionData('invalidateRoot', [configureRoot]),
})

/** Requests each root, after withdrawing those the guard already holds: it rejects a root it holds already. */
export const createRequestConfigurationTxs = (
  guardAddress: string,
  roots: string[],
  heldRoots: string[] = [],
): MetaTransactionData[] => [
  ...roots
    .filter((root) => heldRoots.some((held) => held.toLowerCase() === root.toLowerCase()))
    .map((root) => createInvalidateRootTx(guardAddress, root)),
  ...roots.map((root) => createRequestConfigurationTx(guardAddress, root)),
]

export const createApplyConfigurationTx = (
  guardAddress: string,
  configurations: PolicyConfiguration[],
): MetaTransactionData => ({
  to: guardAddress,
  value: '0',
  data: policyGuardInterface.encodeFunctionData('applyConfiguration', [configurations]),
})

export const getConfigurationRoot = (configurations: PolicyConfiguration[]): string =>
  keccak256(AbiCoder.defaultAbiCoder().encode([`${POLICY_CONFIGURATION_TUPLE}[]`], [configurations]))

const toPolicyConfiguration = (configuration: Result): PolicyConfiguration => {
  const { target, selector, operation, policy, data } = configuration.toObject()
  return { target, selector, operation: Number(operation) === 1 ? 1 : 0, policy, data }
}

/**
 * The configurations a guard call sets, read from its calldata. A request carries only their root, so it returns
 * `requested` only when that hashes to the root.
 */
export const getCallConfigurations = (
  { data }: Pick<MetaTransactionData, 'data'>,
  requested?: PolicyConfiguration[],
): PolicyConfiguration[] | undefined => {
  const fragment = policyGuardInterface.getFunction(data.slice(0, 10))
  if (!fragment) {
    return undefined
  }

  let decoded: Result
  try {
    decoded = policyGuardInterface.decodeFunctionData(fragment, data)
  } catch {
    return undefined
  }

  const [arg] = decoded
  if (fragment.name === 'invalidateRoot') {
    return undefined
  }
  if (fragment.name !== 'requestConfiguration') {
    return Array.from(arg, toPolicyConfiguration)
  }
  if (!requested) {
    return undefined
  }
  try {
    return getConfigurationRoot(requested) === String(arg).toLowerCase() ? requested : undefined
  } catch {
    // A set that cannot be hashed is not the requested one
    return undefined
  }
}

const getRootArgument = (
  method: 'requestConfiguration' | 'invalidateRoot',
  { data }: Pick<MetaTransactionData, 'data'>,
): string | undefined => {
  if (policyGuardInterface.getFunction(data.slice(0, 10))?.name !== method) {
    return undefined
  }

  try {
    const [root] = policyGuardInterface.decodeFunctionData(method, data)
    return String(root).toLowerCase()
  } catch {
    return undefined
  }
}

/** The root a `requestConfiguration` call commits to, lower-cased; undefined for any other call. */
export const getRequestedRoot = (call: Pick<MetaTransactionData, 'data'>): string | undefined =>
  getRootArgument('requestConfiguration', call)

/** The root an `invalidateRoot` call withdraws, lower-cased; undefined for any other call. */
export const getInvalidatedRoot = (call: Pick<MetaTransactionData, 'data'>): string | undefined =>
  getRootArgument('invalidateRoot', call)

/** The root of the configurations an `applyConfiguration` call commits, lower-cased; undefined for any other call. */
export const getAppliedRoot = (call: Pick<MetaTransactionData, 'data'>): string | undefined => {
  if (policyGuardInterface.getFunction(call.data.slice(0, 10))?.name !== 'applyConfiguration') {
    return undefined
  }

  const configurations = getCallConfigurations(call)
  return configurations && getConfigurationRoot(configurations)
}

/** Whether the call is a plain call to a known policy guard on the chain. */
export const isPolicyGuardCall = (chainId: string, call: Pick<MetaTransactionData, 'to' | 'operation'>): boolean =>
  (call.operation ?? OperationType.Call) === OperationType.Call && isPolicyGuardOnChain(chainId, call.to)

export const hasPolicyGuardCall = (chainId: string, calls: MetaTransactionData[]): boolean =>
  calls.some((call) => isPolicyGuardCall(chainId, call))

const GUARD_SETTERS = ['setGuard', 'setModuleGuard']

/** Installing any other guard is not a policy setup, so that batch keeps the generic view. */
const isPolicySetter = (chainId: string, { method, param }: SetupCallDescription): boolean =>
  !GUARD_SETTERS.includes(method) ||
  sameAddress(param?.value, ZERO_ADDRESS) ||
  isPolicyGuardOnChain(chainId, param?.value)

const isSafeSetupCall = (chainId: string, safeAddress: string, call: MetaTransactionData): boolean => {
  const setup = describeSetupCall(call)
  return (
    (call.operation ?? OperationType.Call) === OperationType.Call &&
    sameAddress(call.to, safeAddress) &&
    setup?.target === 'safe' &&
    isPolicySetter(chainId, setup)
  )
}

const isGuardConfigurationCall = (chainId: string, call: MetaTransactionData): boolean =>
  isPolicyGuardCall(chainId, call) && describeSetupCall(call)?.target === 'guard'

/**
 * Whether every call configures a known guard, or sets a known guard, no guard or a fallback handler on the Safe, and sends no
 * value.
 */
export const isPolicySetupOnly = (chainId: string, safeAddress: string, calls: MetaTransactionData[]): boolean =>
  calls.every(
    (call) =>
      BigInt(call.value) === 0n &&
      (isGuardConfigurationCall(chainId, call) || isSafeSetupCall(chainId, safeAddress, call)),
  )

const getGuardRoots = (
  getRoot: (call: MetaTransactionData) => string | undefined,
  chainId: string,
  calls: MetaTransactionData[],
): string[] =>
  calls.flatMap((call) => {
    const root = isPolicyGuardCall(chainId, call) ? getRoot(call) : undefined
    return root ? [root] : []
  })

/** The roots that the calls request from a known guard, lower-cased and in call order. */
export const getRequestedRoots = (chainId: string, calls: MetaTransactionData[]): string[] =>
  getGuardRoots(getRequestedRoot, chainId, calls)

/**
 * Whether the configuration from CGW hashes to none of the roots that the calls request from our guard, so its rules
 * are not the ones a signer approves.
 */
export const isRequestedRootMismatch = (
  chainId: string,
  calls: MetaTransactionData[],
  configurations: PolicyConfiguration[],
): boolean => !getRequestedRoots(chainId, calls).includes(getConfigurationRoot(configurations))

/**
 * Whether the configuration from CGW hashes to none of the roots that the calls withdraw from our guard, so its rules
 * are not the ones the cancel stops.
 */
export const isInvalidatedRootMismatch = (
  chainId: string,
  calls: MetaTransactionData[],
  configurations: PolicyConfiguration[],
): boolean => !getGuardRoots(getInvalidatedRoot, chainId, calls).includes(getConfigurationRoot(configurations))

/** The known guard that a policy setup puts in both guard slots of the Safe; undefined for any other calls. */
export const getInstalledGuard = (
  chainId: string,
  safeAddress: string,
  calls: MetaTransactionData[],
): string | undefined => {
  if (!isPolicySetupOnly(chainId, safeAddress, calls)) {
    return undefined
  }

  const setters = calls
    .flatMap((call) => describeSetupCall(call) ?? [])
    .filter(({ method }) => GUARD_SETTERS.includes(method))
  const guard = setters[0]?.param?.value
  const isInBothSlots =
    GUARD_SETTERS.every((setter) => setters.some(({ method }) => method === setter)) &&
    setters.every(({ param }) => sameAddress(param?.value, guard))

  return isInBothSlots && isPolicyGuardOnChain(chainId, guard) ? guard : undefined
}
