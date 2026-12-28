import type { JsonRpcProvider } from 'ethers'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { GUARD_STORAGE_SLOT, MODULE_GUARD_STORAGE_SLOT } from '../public/constants'
import { readWithFailureLog } from './readWithFailureLog'

export type GuardSlots = { txGuard: string; moduleGuard: string }

const toAddress = (slot: string): string => checksumAddress(`0x${slot.slice(2).padStart(64, '0').slice(-40)}`)

export const readGuardSlots = (provider: JsonRpcProvider, safeAddress: string): Promise<GuardSlots> =>
  readWithFailureLog(provider, ErrorCodes._653, async () => {
    const [txGuard, moduleGuard] = await Promise.all([
      provider.getStorage(safeAddress, GUARD_STORAGE_SLOT),
      provider.getStorage(safeAddress, MODULE_GUARD_STORAGE_SLOT),
    ])
    return { txGuard: toAddress(txGuard), moduleGuard: toAddress(moduleGuard) }
  })
