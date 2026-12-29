import type Safe from '@safe-global/protocol-kit'
import type { SafeTransaction } from '@safe-global/types-kit'

/** A Safe SDK whose `method` resolves to `safeTx`, for flows that build their transaction on mount */
export const safeSDKResolving = (method: keyof Safe, safeTx: SafeTransaction): Safe =>
  ({ [method]: jest.fn().mockResolvedValue(safeTx) }) as unknown as Safe

/** A Safe SDK whose `createTransaction` resolves to `safeTx` */
export const safeSDKCreating = (safeTx: SafeTransaction): Safe => safeSDKResolving('createTransaction', safeTx)
