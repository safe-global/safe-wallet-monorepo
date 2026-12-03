import type Safe from '@safe-global/protocol-kit'
import type { SafeTransaction } from '@safe-global/types-kit'

/** A Safe SDK whose `createTransaction` resolves to `safeTx`, for flows that build their transaction on mount */
export const safeSDKCreating = (safeTx: SafeTransaction): Safe =>
  ({ createTransaction: jest.fn().mockResolvedValue(safeTx) }) as unknown as Safe
