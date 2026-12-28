import { Interface, type JsonRpcProvider } from 'ethers'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { POLICY_GUARD_ABI } from '@safe-global/utils/services/policy-guard/policyGuardAbi'
import { readWithFailureLog } from './readWithFailureLog'

const guardInterface = new Interface(POLICY_GUARD_ABI)

/** The guard's root-activation delay, in seconds */
export const readGuardDelay = async (provider: JsonRpcProvider, guardAddress: string): Promise<number> => {
  const data = guardInterface.encodeFunctionData('DELAY')
  const result = await readWithFailureLog(provider, ErrorCodes._657, () => provider.call({ to: guardAddress, data }))
  const [delay] = guardInterface.decodeFunctionResult('DELAY', result)
  return Number(delay)
}
