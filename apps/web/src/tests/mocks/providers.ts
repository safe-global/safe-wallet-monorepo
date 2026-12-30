import type { Eip1193Provider } from 'ethers'

export const MockEip1193Provider = {
  request: vi.fn(),
} as unknown as Eip1193Provider
