import { Interface, type JsonRpcProvider } from 'ethers'
import { OperationType } from '@safe-global/types-kit'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { POLICY_GUARD_ABI } from '@safe-global/utils/services/policy-guard/policyGuardAbi'
import { getRpcErrorContext } from '@/hooks/wallets/rpcEndpointInfo'
import { logError } from '@/services/exceptions'
import { isRateLimitError } from '@/utils/transaction-errors'

const guardInterface = new Interface(POLICY_GUARD_ABI)

export type SetterPolicyRequest = { guardAddress: string; safeAddress: string; setterSelector: string }

/** The policy that decides whether the Safe may call the setter on itself. */
export const readSetterPolicy = async (
  provider: JsonRpcProvider,
  { guardAddress, safeAddress, setterSelector }: SetterPolicyRequest,
): Promise<string> => {
  let result: string
  try {
    result = await provider.call({
      to: guardAddress,
      data: guardInterface.encodeFunctionData('getPolicy', [
        safeAddress,
        safeAddress,
        setterSelector,
        OperationType.Call,
      ]),
    })
  } catch (error) {
    if (!isRateLimitError(error)) {
      logError(ErrorCodes._665, error, getRpcErrorContext(provider))
    }
    throw error
  }

  return guardInterface.decodeFunctionResult('getPolicy', result).policy
}
