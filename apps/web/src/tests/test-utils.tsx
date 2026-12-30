import type { Mock } from 'vitest'
import type { RenderHookOptions } from '@testing-library/react'
import { act, render, renderHook, within } from '@testing-library/react'
import type { NextRouter } from 'next/router'
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime'
import { type RootState, makeStore, useHydrateStore, setStoreInstance } from '@/store'
import * as web3 from '@/hooks/wallets/web3ReadOnly'
import * as web3ReadOnly from '@/hooks/wallets/web3ReadOnly'
import { Provider } from 'react-redux'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { faker } from '@faker-js/faker'
import { userEvent } from '@testing-library/user-event'
import { createMockWeb3Provider, type MockCallImplementation } from '@safe-global/utils/tests/web3Provider'
import useLocalStorage from '@/services/local-storage/useLocalStorage'

export const getAppName = (): string => {
  const isOfficialHost = process.env.NEXT_PUBLIC_IS_OFFICIAL_HOST === 'true'
  return isOfficialHost ? 'Safe{Wallet}' : 'Wallet fork'
}

export const createAppNameRegex = (template: string): RegExp => {
  const appName = getAppName()
  const escapedAppName = appName.replace(/[{}]/g, '\\$&')
  return new RegExp(template.replace('{APP_NAME}', escapedAppName))
}

const mockRouter = (props: Partial<NextRouter> = {}): NextRouter => ({
  asPath: '/',
  basePath: '/',
  back: vi.fn(() => Promise.resolve(true)),
  beforePopState: vi.fn(() => Promise.resolve(true)),
  events: {
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
  },

  isFallback: false,
  isLocaleDomain: true,
  isPreview: true,
  isReady: true,
  pathname: '/',
  push: vi.fn(() => Promise.resolve(true)),
  prefetch: vi.fn(() => Promise.resolve()),
  reload: vi.fn(() => Promise.resolve(true)),
  replace: vi.fn(() => Promise.resolve(true)),
  route: '/',
  query: {},
  forward: () => void 0,
  ...props,
})

// Add in any providers here if necessary:
// (ReduxProvider, ThemeProvider, etc)
const getProviders: (options: {
  routerProps?: Partial<NextRouter>
  initialReduxState?: Partial<RootState>
}) => React.JSXElementConstructor<{ children: React.ReactNode }> = ({ routerProps, initialReduxState }) =>
  function ProviderComponent({ children }) {
    const store = makeStore(initialReduxState)

    // Set the store instance for imperative usage (e.g., in async functions)
    setStoreInstance(store)

    useHydrateStore(store)

    return (
      <Provider store={store}>
        <RouterContext.Provider value={mockRouter(routerProps)}>{children}</RouterContext.Provider>
      </Provider>
    )
  }

const customRender = (
  ui: React.ReactElement,
  options?: { routerProps?: Partial<NextRouter>; initialReduxState?: Partial<RootState> },
) => {
  const wrapper = getProviders({
    routerProps: options?.routerProps || {},
    initialReduxState: options?.initialReduxState,
  })

  return render(ui, { wrapper, ...options })
}

function customRenderHook<Result, Props>(
  render: (initialProps: Props) => Result,
  options?: RenderHookOptions<Props> & { routerProps?: Partial<NextRouter>; initialReduxState?: Partial<RootState> },
) {
  const Providers = getProviders({
    routerProps: options?.routerProps || {},
    initialReduxState: options?.initialReduxState,
  })
  const InnerWrapper = options?.wrapper
  const wrapper: React.JSXElementConstructor<{ children: React.ReactNode }> = ({ children }) => (
    <Providers>{InnerWrapper ? <InnerWrapper>{children}</InnerWrapper> : children}</Providers>
  )

  return renderHook(render, { ...options, wrapper })
}

export const fakerChecksummedAddress = () => checksumAddress(faker.finance.ethereumAddress())

/** Checksummed address with the first and last 4 hex characters of `address` and a random middle. */
export const fakerLookalikeAddress = (address: string) =>
  checksumAddress(
    `0x${address.slice(2, 6)}${faker.string.hexadecimal({ length: 32, prefix: '' })}${address.slice(-4)}`.toLowerCase(),
  )

/**
 * Stub `navigator.clipboard.writeText` and return the mock so tests can assert
 * what was copied. Keeps clipboard mocking consistent across test files.
 */
export const mockClipboard = (): Mock => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  return writeText
}

/**
 * Removes a key from localStorage and from the in-memory copy that useLocalStorage keeps per key.
 * Removing it from localStorage alone leaves the old value in that copy for the next test.
 */
export const clearLocalStorageKey = (key: string): void => {
  const { result } = renderHook(() => useLocalStorage<unknown>(key))
  act(() => result.current[1](() => undefined))
}

// https://testing-library.com/docs/user-event/intro#writing-tests-with-userevent
export const renderWithUserEvent = (
  ui: React.ReactElement,
  options?: {
    routerProps?: Partial<NextRouter>
    initialReduxState?: Partial<RootState>
    advanceTimers?: (delay: number) => Promise<void> | void
  },
) => {
  const { advanceTimers, ...renderOptions } = options ?? {}

  return {
    user: userEvent.setup(advanceTimers ? { advanceTimers } : {}),
    ...customRender(ui, renderOptions),
  }
}

export const renderOnFakeClock = (
  ui: React.ReactElement,
  options?: Omit<NonNullable<Parameters<typeof renderWithUserEvent>[1]>, 'advanceTimers'>,
) => renderWithUserEvent(ui, { ...options, advanceTimers: async (ms) => void (await vi.advanceTimersByTimeAsync(ms)) })

export const advanceClock = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

export const mockWeb3Provider = (
  callImplementations: MockCallImplementation[],
  resolveName?: (name: string) => string,
  chainId?: string,
) => {
  const web3Provider = createMockWeb3Provider(callImplementations, resolveName, chainId)
  // Mock both the re-exports from web3.ts and direct imports from web3ReadOnly.ts
  vi.spyOn(web3, 'useWeb3ReadOnly').mockReturnValue(web3Provider)
  vi.spyOn(web3, 'getWeb3ReadOnly').mockReturnValue(web3Provider)
  vi.spyOn(web3ReadOnly, 'useWeb3ReadOnly').mockReturnValue(web3Provider)
  vi.spyOn(web3ReadOnly, 'getWeb3ReadOnly').mockReturnValue(web3Provider)
  return web3Provider
}

export const getFieldValue = (container: HTMLElement, title: string): HTMLElement => {
  const titleCell = within(container)
    .getAllByTestId('tx-row-title')
    .find((cell) => cell.textContent === title)
  const valueCell = titleCell?.nextElementSibling
  if (!(valueCell instanceof HTMLElement)) {
    throw new Error(`No transaction details row titled "${title}"`)
  }
  return valueCell
}

// eslint-disable-next-line no-restricted-syntax -- tests import Testing Library and these wrappers from one module
export * from '@testing-library/react'

// override render method
export { customRender as render }
export { customRenderHook as renderHook }
