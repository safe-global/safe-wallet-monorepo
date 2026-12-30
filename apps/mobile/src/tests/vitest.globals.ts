import { vi } from 'vitest'

// The mocks that native libraries ship call `jest.fn()`.
Object.assign(globalThis, { jest: vi })
