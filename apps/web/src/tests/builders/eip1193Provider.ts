import { type EIP1193Provider } from '@web3-onboard/core'
import { Builder } from '../Builder'

export const eip1193ProviderBuilder = () =>
  Builder.new<EIP1193Provider>().with({
    disconnect: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
    request: vi.fn(),
  })
