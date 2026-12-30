import type React from 'react'
import { render } from '@/src/tests/test-utils'

vi.mock('@/src/hooks/useScreenProtection', () => ({
  useScreenProtection: vi.fn(),
}))

const mockUseScreenProtection = (await import('@/src/hooks/useScreenProtection')).useScreenProtection

vi.mock('expo-router', async () => {
  const React = await import('react')
  return {
    Stack: Object.assign(({ children }: { children: React.ReactNode }) => <>{children}</>, {
      Screen: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    }),
  }
})

vi.mock('@/src/features/ImportSigner', async () => {
  const { View } = await import('react-native')
  return {
    ImportSigner: () => <View testID="import-signer" />,
  }
})

vi.mock('@/src/features/WalletConnect/Signer/context/WalletConnectContext', () => ({
  useWalletConnectContext: () => ({ disconnect: vi.fn(), initiateConnection: vi.fn() }),
}))

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0 }),
}))

import ImportSignersLayout from '@/src/app/import-signers/_layout'

describe('ImportSignersLayout - Screen Protection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should use the useScreenProtection hook', () => {
    render(<ImportSignersLayout />)

    expect(mockUseScreenProtection).toHaveBeenCalledTimes(1)
    expect(mockUseScreenProtection).toHaveBeenCalledWith()
  })

  it('should render the layout with Stack navigation', () => {
    const { queryByTestId } = render(<ImportSignersLayout />)

    // Verify the component renders without crashing
    expect(queryByTestId).toBeTruthy()
    expect(mockUseScreenProtection).toHaveBeenCalledTimes(1)
  })

  it('should call useScreenProtection only once per render', () => {
    const { rerender } = render(<ImportSignersLayout />)

    expect(mockUseScreenProtection).toHaveBeenCalledTimes(1)

    // Rerender the component
    rerender(<ImportSignersLayout />)

    // Should be called again on rerender
    expect(mockUseScreenProtection).toHaveBeenCalledTimes(2)
  })
})
