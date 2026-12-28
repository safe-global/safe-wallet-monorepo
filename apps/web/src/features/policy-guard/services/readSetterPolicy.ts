import { Interface, type JsonRpcProvider } from 'ethers'
import { OperationType } from '@safe-global/types-kit'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { POLICY_GUARD_ABI } from '@safe-global/utils/services/policy-guard/policyGuardAbi'
import { readWithFailureLog } from './readWithFailureLog'

const guardInterface = new Interface(POLICY_GUARD_ABI)

export type SetterPolicyRequest = { guardAddress: string; safeAddress: string; setterSelector: string }

/** The policy that decides whether the Safe may call the setter on itself. */
export const readSetterPolicy = async (
  provider: JsonRpcProvider,
  { guardAddress, safeAddress, setterSelector }: SetterPolicyRequest,
): Promise<string> => {
  const data = guardInterface.encodeFunctionData('getPolicy', [
    safeAddress,
    safeAddress,
    setterSelector,
    OperationType.Call,
  ])
  const result = await readWithFailureLog(provider, ErrorCodes._665, () => provider.call({ to: guardAddress, data }))
  return guardInterface.decodeFunctionResult('getPolicy', result).policy
}
