import type ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { logError } from '@/services/exceptions'

/** Loads a reader on its first use: its RPC error helpers pull contract ABIs that an always-loaded hook must not. */
export const loadReader = async <T>(load: () => Promise<T>, errorCode: ErrorCodes): Promise<T> => {
  try {
    return await load()
  } catch (error) {
    logError(errorCode, error)
    throw error
  }
}
