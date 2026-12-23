import { Interface, ZeroAddress } from 'ethers'
import type { OperationType } from '@safe-global/types-kit'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { Address } from '@safe-global/utils/utils/formatters'
import { POLICY_ERRORS_ABI, POLICY_GUARD_ABI } from './policyGuardAbi'

const guardIface = new Interface([...POLICY_GUARD_ABI, ...POLICY_ERRORS_ABI])

export type GuardCheckTransaction = {
  to: string
  value: string | bigint
  data: string
  operation: OperationType
  safeTxGas?: string | bigint
  baseGas?: string | bigint
  gasPrice?: string | bigint
  gasToken?: string
  refundReceiver?: string
}

/** Calldata for the guard's checkTransaction; gas fields not yet set default to zero, as the guard requires. */
export const encodeGuardCheck = (tx: GuardCheckTransaction): string =>
  guardIface.encodeFunctionData('checkTransaction', [
    tx.to,
    tx.value,
    tx.data || '0x',
    tx.operation,
    tx.safeTxGas ?? 0n,
    tx.baseGas ?? 0n,
    tx.gasPrice ?? 0n,
    tx.gasToken ?? ZeroAddress,
    tx.refundReceiver ?? ZeroAddress,
    '0x',
    ZeroAddress,
  ])

export type GuardCheckResult =
  | { status: 'no-policy' }
  | { status: 'denied'; policy: Address; reason?: string }
  | { status: 'unsupported'; reason: string }
  | { status: 'unknown' }

const parseError = (data: string | undefined) => {
  if (!data || data === '0x') {
    return null
  }
  try {
    return guardIface.parseError(data)
  } catch {
    return null
  }
}

const UNSUPPORTED_ERRORS: readonly string[] = [
  'NonZeroGasPrice',
  'NonZeroSafeTxGas',
  'GuardTargetDenied',
  'ModuleConfigurationDenied',
]

export const decodeGuardCheckFailure = (revertData: string | undefined): GuardCheckResult => {
  const parsed = parseError(revertData)
  if (!parsed) {
    return { status: 'unknown' }
  }

  if (parsed.name === 'PolicyReverted') {
    const policy = parsed.args[0] as Address
    const reason = parsed.args[1] as string
    const inner = parseError(reason)

    // A recursing policy (MultiSendPolicy) forwards the verdict on the inner call, which is the useful one.
    if (inner?.name === 'AccessDenied' || inner?.name === 'PolicyReverted') {
      return decodeGuardCheckFailure(reason)
    }

    return { status: 'denied', policy, reason: inner?.name }
  }

  if (parsed.name === 'AccessDenied') {
    const policy = parsed.args[0] as Address
    return sameAddress(policy, ZeroAddress) ? { status: 'no-policy' } : { status: 'denied', policy }
  }

  if (UNSUPPORTED_ERRORS.includes(parsed.name)) {
    return { status: 'unsupported', reason: parsed.name }
  }

  return { status: 'unknown' }
}
