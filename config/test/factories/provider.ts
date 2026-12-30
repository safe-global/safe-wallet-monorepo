import { generateTxHash } from './addresses'

export interface MockProviderOptions {
  chainId?: bigint | string
  rpcUrl?: string
  blockNumber?: number
  gasPrice?: bigint
  maxFeePerGas?: bigint
  maxPriorityFeePerGas?: bigint
  nonce?: number
  gasLimit?: bigint
}

export const createMockProvider = (options: MockProviderOptions = {}) => {
  const chainId = typeof options.chainId === 'string' ? BigInt(options.chainId) : (options.chainId ?? BigInt(1))
  const rpcUrl = options.rpcUrl ?? 'https://rpc.example.com'

  return {
    getNetwork: vi.fn().mockResolvedValue({ chainId }),
    _getConnection: vi.fn().mockReturnValue({ url: rpcUrl }),
    getBlockNumber: vi.fn().mockResolvedValue(options.blockNumber ?? 12345678),
    getTransactionCount: vi.fn().mockResolvedValue(options.nonce ?? 0),
    getFeeData: vi.fn().mockResolvedValue({
      gasPrice: options.gasPrice ?? BigInt('1000000000'),
      maxFeePerGas: options.maxFeePerGas ?? BigInt('2000000000'),
      maxPriorityFeePerGas: options.maxPriorityFeePerGas ?? BigInt('1000000000'),
    }),
    estimateGas: vi.fn().mockResolvedValue(options.gasLimit ?? BigInt('21000')),
    broadcastTransaction: vi.fn().mockResolvedValue({ hash: generateTxHash() }),
    getTransaction: vi.fn().mockResolvedValue(null),
    getTransactionReceipt: vi.fn().mockResolvedValue(null),
    call: vi.fn().mockResolvedValue('0x'),
    send: vi.fn().mockResolvedValue('0x'),
  }
}

export type MockProvider = ReturnType<typeof createMockProvider>

export const createMockWeb3ReadOnly = (options: MockProviderOptions = {}) => {
  return createMockProvider(options)
}
