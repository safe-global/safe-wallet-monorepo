import type { JsonRpcProvider } from 'ethers'
import type ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { getRpcErrorContext } from '@/hooks/wallets/rpcEndpointInfo'
import { logError } from '@/services/exceptions'
import { isRateLimitError } from '@/utils/transaction-errors'

/** Runs the read and logs its failure, unless the RPC rate-limits it, before the failure is thrown on. */
export const readWithFailureLog = async <T>(
  provider: JsonRpcProvider,
  errorCode: ErrorCodes,
  read: () => Promise<T>,
): Promise<T> => {
  try {
    return await read()
  } catch (error) {
    if (!isRateLimitError(error)) {
      logError(errorCode, error, getRpcErrorContext(provider))
    }
    throw error
  }
}
