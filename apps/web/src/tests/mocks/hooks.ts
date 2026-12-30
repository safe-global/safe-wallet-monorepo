import type { Mock } from 'vitest'
import useSafeInfo from '@/hooks/useSafeInfo'
import useChainId from '@/hooks/useChainId'
import { useCurrentChain, useHasFeature } from '@/hooks/useChains'
import useWallet from '@/hooks/wallets/useWallet'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'
import type { ExtendedSafeInfo } from '@safe-global/store/slices/SafeInfo/types'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { chainBuilder } from '@/tests/builders/chains'
import { connectedWalletBuilder } from '@/tests/builders/wallet'

/**
 * Sets the return value for a mocked `useSafeInfo` hook.
 * Requires `vi.mock('@/hooks/useSafeInfo')` at the top of the test file.
 */
export function mockSafeInfo(overrides?: Partial<ExtendedSafeInfo>) {
  const safe = extendedSafeInfoBuilder()
    .with(overrides ?? {})
    .build()
  const mock = useSafeInfo as Mock
  mock.mockReturnValue({
    safe,
    safeAddress: safe.address.value,
    safeLoaded: true,
    safeLoading: false,
  })
  return safe
}

/**
 * Sets the return value for a mocked `useChainId` hook.
 * Requires `vi.mock('@/hooks/useChainId')` at the top of the test file.
 */
export function mockChainId(chainId = '1') {
  const mock = useChainId as Mock
  mock.mockReturnValue(chainId)
}

/**
 * Sets the return value for a mocked `useCurrentChain` hook.
 * Requires `vi.mock('@/hooks/useChains')` at the top of the test file.
 */
export function mockCurrentChain(overrides?: Partial<Chain>) {
  const chain = chainBuilder()
    .with(overrides ?? {})
    .build()
  const mock = useCurrentChain as Mock
  mock.mockReturnValue(chain)
  return chain
}

/**
 * Sets the return value for a mocked `useHasFeature` hook.
 * Requires `vi.mock('@/hooks/useChains')` at the top of the test file.
 *
 * Pass a record of feature name to boolean, or a single boolean
 * for all features.
 */
export function mockHasFeature(features: Record<string, boolean> | boolean) {
  const mock = useHasFeature as Mock
  if (typeof features === 'boolean') {
    mock.mockReturnValue(features)
  } else {
    mock.mockImplementation((feature: string) => features[feature] ?? false)
  }
}

/**
 * Sets the return value for a mocked `useWallet` hook.
 * Requires `vi.mock('@/hooks/wallets/useWallet')` at the top of the test file.
 *
 * Pass `null` to simulate a disconnected wallet.
 */
export function mockWallet(wallet?: Partial<ConnectedWallet> | null) {
  const mock = useWallet as Mock
  if (wallet === null) {
    mock.mockReturnValue(null)
    return null
  }
  const built = connectedWalletBuilder()
    .with(wallet ?? {})
    .build()
  mock.mockReturnValue(built)
  return built
}

/**
 * Sets the return value for a mocked `useIsSafeOwner` hook.
 * Requires `vi.mock('@/hooks/useIsSafeOwner')` at the top of the test file.
 */
export function mockIsSafeOwner(isOwner = true) {
  const mock = useIsSafeOwner as Mock
  mock.mockReturnValue(isOwner)
}
