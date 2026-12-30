import { vi } from 'vitest'

// Testing Library moves the fake clock in waitFor and findBy* only when it finds a `jest` global.
Object.assign(globalThis, { jest: { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) } })
