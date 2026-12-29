// Used for __tests__/testing-library.js
// Learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom'
import { configure } from '@testing-library/react'
import { server } from '@/tests/server'
import { faker } from '@faker-js/faker'
import { FAKE_CLOCK_START } from './jest.clock.cjs'

// Seed faker for deterministic test data
faker.seed(123)

// waitFor and findBy* give up after 1 s by default, which slow CI runners exceed
configure({ asyncUtilTimeout: process.env.CI ? 3_000 : 1_000 })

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

// jest-fixed-jsdom exposes Node's BroadcastChannel, whose open port (from makeStore) keeps Jest from exiting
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

jest.mock('@web3-onboard/coinbase', () => jest.fn())
jest.mock('@web3-onboard/injected-wallets', () => ({ ProviderLabel: { MetaMask: 'MetaMask' } }))
jest.mock('@web3-onboard/walletconnect', () => jest.fn())

// Mock Datadog RUM SDK to prevent it from loading during tests
jest.mock(
  '@datadog/browser-rum',
  () => ({
    datadogRum: {
      init: jest.fn(),
      addAction: jest.fn(),
      addError: jest.fn(),
      setGlobalContextProperty: jest.fn(),
      getInitConfiguration: jest.fn(),
      setTrackingConsent: jest.fn(),
    },
  }),
  { virtual: true },
)

const mockOnboardState = {
  chains: [],
  walletModules: [],
  wallets: [],
  accountCenter: {},
}

jest.mock('@web3-onboard/core', () => () => ({
  connectWallet: jest.fn(),
  disconnectWallet: jest.fn(),
  setChain: jest.fn(),
  state: {
    select: (key) => ({
      subscribe: (next) => {
        next(mockOnboardState[key])

        return {
          unsubscribe: jest.fn(),
        }
      },
    }),
    get: () => mockOnboardState,
  },
}))

// This is required for jest.spyOn to work with imported modules.
// After Next 13, imported modules have `configurable: false` for named exports,
// which means that `jest.spyOn` cannot modify the exported function.
const defineProperty = Object.defineProperty
Object.defineProperty = (obj, prop, desc) => {
  if (prop !== 'prototype') {
    desc.configurable = true
  }
  return defineProperty(obj, prop, desc)
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

// Jest installs the fake clock once per file, so each test puts it back and resets it to the configured start
beforeEach(() => {
  if (!Object.prototype.hasOwnProperty.call(setTimeout, 'clock')) {
    jest.useFakeTimers()
  }
  jest.setSystemTime(FAKE_CLOCK_START)
})

afterEach(() => server.resetHandlers())
afterAll(() => server.close())
