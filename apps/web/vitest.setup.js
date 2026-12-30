// Copies Date's methods when it loads, so it must load before the fake clock replaces Date
import '@date-fns/tz'
import '@testing-library/jest-dom/vitest'
import { configure, getConfig } from '@testing-library/react'
import { server } from '@/tests/server'
import { faker } from '@faker-js/faker'
import { FAKE_CLOCK_START } from './vitest.clock'

// Seed faker for deterministic test data
faker.seed(123)

// The first import of a lazy component takes real time, which moves the clock past the default timeout of 1 s
configure({ asyncUtilTimeout: process.env.CI ? 10_000 : 5_000 })

// The fake clock would run waitFor and findBy* out of time while a lazy component is still being imported
const { unstable_advanceTimersWrapper: advanceInAct } = getConfig()
configure({
  unstable_advanceTimersWrapper: async (advance) => {
    await advanceInAct(advance)
    await vi.dynamicImportSettled()
    // Runs the effects of what rendered meanwhile, so the next check does not see a half-finished update
    await advanceInAct(async () => {})
  },
})

// jsdom lacks the Pointer Events API that Base UI components (shadcn/ui) rely on.
// Polyfill only what's missing so interaction tests (e.g. clicking a Base UI Checkbox)
// don't throw "PointerEvent is not defined". Purely additive.
if (typeof MouseEvent !== 'undefined' && typeof globalThis.PointerEvent === 'undefined') {
  class PointerEvent extends MouseEvent {
    constructor(type, params = {}) {
      super(type, params)
      this.pointerId = params.pointerId ?? 0
      this.pointerType = params.pointerType ?? 'mouse'
      this.isPrimary = params.isPrimary ?? false
    }
  }
  globalThis.PointerEvent = PointerEvent
}
if (typeof Element !== 'undefined') {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false)
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture ?? (() => {})
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture ?? (() => {})
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {})
}

// jsdom lacks matchMedia, which the `useIsMobile` hook (and other responsive hooks that
// replace MUI's useMediaQuery) rely on. Default to desktop: width-based queries (useIsMobile)
// resolve false, while `(pointer: fine)` resolves true so MUI-X date pickers render their
// editable desktop variant in tests. Additive.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query) => ({
    matches: typeof query === 'string' && query.includes('pointer: fine'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}

// jsdom lacks ResizeObserver, which layout code (e.g. PageLayout's dynamic topbar height
// measurement) relies on. Provide a no-op implementation so mounting those components
// doesn't throw. Additive.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

// Node's BroadcastChannel has an open port (from makeStore) that keeps the worker from exiting
globalThis.BroadcastChannel = class BroadcastChannel {
  postMessage() {}
  addEventListener() {}
  removeEventListener() {}
  close() {}
}

// jsdom checks a cookie's expires date against the real date, so a cookie that expires on the fake clock is dropped at once
if (typeof Document !== 'undefined') {
  const cookieProperty = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')
  Object.defineProperty(Document.prototype, 'cookie', {
    ...cookieProperty,
    set(value) {
      const withMaxAge = value.replace(
        /;\s*expires=([^;]*)/i,
        (_, date) => `; max-age=${Math.round((Date.parse(date) - Date.now()) / 1000)}`,
      )
      cookieProperty.set.call(this, withMaxAge)
    },
  })
}

vi.mock('@web3-onboard/coinbase', () => ({ default: vi.fn() }))
vi.mock('@web3-onboard/injected-wallets', () => ({ ProviderLabel: { MetaMask: 'MetaMask' } }))
vi.mock('@web3-onboard/walletconnect', () => ({ default: vi.fn() }))

// Mock Datadog RUM SDK to prevent it from loading during tests
vi.mock('@datadog/browser-rum', () => ({
  datadogRum: {
    init: vi.fn(),
    addAction: vi.fn(),
    addError: vi.fn(),
    setGlobalContextProperty: vi.fn(),
    getInitConfiguration: vi.fn(),
    setTrackingConsent: vi.fn(),
  },
}))

const mockOnboardState = {
  chains: [],
  walletModules: [],
  wallets: [],
  accountCenter: {},
}

vi.mock('@web3-onboard/core', () => ({
  default: () => ({
    connectWallet: vi.fn(),
    disconnectWallet: vi.fn(),
    setChain: vi.fn(),
    state: {
      select: (key) => ({
        subscribe: (next) => {
          next(mockOnboardState[key])

          return {
            unsubscribe: vi.fn(),
          }
        },
      }),
      get: () => mockOnboardState,
    },
  }),
}))

// Installed before the test file loads, so module-level timers run on the fake clock too
vi.useFakeTimers()

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

// A test can remove or move the fake clock, so each test puts it back and resets it to the configured start
beforeEach(() => {
  if (!vi.isFakeTimers()) {
    vi.useFakeTimers()
  }
  vi.setSystemTime(FAKE_CLOCK_START)
})

afterEach(() => server.resetHandlers())
afterAll(() => {
  server.close()
  // Stops the clock, so no timer fires after the environment is torn down
  vi.useRealTimers()
})
