import { generateChecksummedAddress, generateTxHash } from './addresses'

export interface MockProtocolKitOptions {
  address?: string
  threshold?: number
  owners?: string[]
  nonce?: number
  version?: string
}

export const createMockProtocolKit = (options: MockProtocolKitOptions = {}) => ({
  createTransaction: vi.fn(),
  signTransaction: vi.fn(),
  executeTransaction: vi.fn(),
  getTransactionHash: vi.fn().mockResolvedValue(generateTxHash()),
  getThreshold: vi.fn().mockResolvedValue(options.threshold ?? 1),
  getOwners: vi.fn().mockResolvedValue(options.owners ?? [generateChecksummedAddress()]),
  getOwnersWhoApprovedTx: vi.fn().mockResolvedValue([]),
  getEncodedTransaction: vi.fn().mockResolvedValue('0x'),
  getAddress: vi.fn().mockResolvedValue(options.address ?? generateChecksummedAddress()),
  getNonce: vi.fn().mockResolvedValue(options.nonce ?? 0),
  getContractVersion: vi.fn().mockResolvedValue(options.version ?? '1.3.0'),
})

export type MockProtocolKit = ReturnType<typeof createMockProtocolKit>

export const createMockSafeSDK = (options: MockProtocolKitOptions = {}) => {
  return createMockProtocolKit(options)
}
