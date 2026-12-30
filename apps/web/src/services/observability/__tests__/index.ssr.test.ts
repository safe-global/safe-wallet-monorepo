/**
 * @vitest-environment node
 */
const mockProvider = {
  name: 'Mock',
  init: vi.fn().mockResolvedValue(undefined),
  getLogger: vi.fn(),
  captureError: vi.fn(),
}

vi.mock('../factory', () => ({
  createObservabilityProvider: vi.fn(() => mockProvider),
}))

import { initObservability } from '../index'

describe('initObservability on the server', () => {
  it('should be a no-op', () => {
    initObservability()

    expect(mockProvider.init).not.toHaveBeenCalled()
  })
})
