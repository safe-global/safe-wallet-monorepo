import type React from 'react'
import { render, fireEvent } from '@/src/tests/test-utils'
import { WalletConnectBadge } from './WalletConnectBadge'
import { faker } from '@faker-js/faker'
import { Image } from 'expo-image'
import { SafeFontIcon } from '@/src/components/SafeFontIcon'

const mockAddress = faker.string.hexadecimal({ length: 40 })
const mockWalletIcon = faker.image.url()
const otherWalletIcon = faker.image.url()

vi.mock('@/src/store/hooks', () => ({
  useAppSelector: vi.fn(),
  useAppDispatch: vi.fn(),
}))

vi.mock('@/src/features/WalletConnect/Signer/hooks/useWalletConnectStatus', () => ({
  useWalletConnectStatus: vi.fn(),
}))

const { useAppSelector } = await import('@/src/store/hooks')
const { useWalletConnectStatus } = await import('@/src/features/WalletConnect/Signer/hooks/useWalletConnectStatus')

function renderBadge(props: Partial<React.ComponentProps<typeof WalletConnectBadge>> = {}) {
  return render(<WalletConnectBadge address={mockAddress} testID="wc-badge" {...props} />)
}

function getBadgeBg(props: Partial<React.ComponentProps<typeof WalletConnectBadge>> = {}) {
  const result = renderBadge(props)
  const bg = result.getByTestId('wc-badge').props.style.backgroundColor
  result.unmount()
  return bg
}

describe('WalletConnectBadge', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('null rendering', () => {
    it('renders null when no wallet icon is available', () => {
      vi.mocked(useAppSelector).mockReturnValue(undefined)
      vi.mocked(useWalletConnectStatus).mockReturnValue(false)

      const { queryByTestId } = renderBadge()

      expect(queryByTestId('wc-badge')).toBeNull()
    })

    it('renders null when WC signer has no walletIcon', () => {
      vi.mocked(useAppSelector).mockReturnValue({ type: 'walletconnect', walletIcon: undefined })
      vi.mocked(useWalletConnectStatus).mockReturnValue(true)

      const { queryByTestId } = renderBadge()

      expect(queryByTestId('wc-badge')).toBeNull()
    })

    it('renders null after image fails to load', () => {
      vi.mocked(useAppSelector).mockReturnValue({ type: 'walletconnect', walletIcon: mockWalletIcon })
      vi.mocked(useWalletConnectStatus).mockReturnValue(true)

      const { UNSAFE_getByType, queryByTestId } = renderBadge({ status: 'connected' })

      expect(queryByTestId('wc-badge')).toBeTruthy()

      fireEvent(UNSAFE_getByType(Image), 'error')

      expect(queryByTestId('wc-badge')).toBeNull()
    })
  })

  describe('wallet icon resolution', () => {
    it('prefers walletIcon prop over signer walletIcon', () => {
      vi.mocked(useAppSelector).mockReturnValue({ type: 'walletconnect', walletIcon: mockWalletIcon })
      vi.mocked(useWalletConnectStatus).mockReturnValue(true)

      const { UNSAFE_getByType } = renderBadge({ walletIcon: otherWalletIcon })
      const imageSource = UNSAFE_getByType(Image).props.source

      expect(imageSource).toBe(otherWalletIcon)
    })

    it('falls back to signer wallet icon prop when no walletIcon prop is provided', () => {
      vi.mocked(useAppSelector).mockReturnValue(undefined)
      vi.mocked(useWalletConnectStatus).mockReturnValue(false)

      const { UNSAFE_getByType } = renderBadge({ walletIcon: mockWalletIcon, status: 'error' })
      const imageSource = UNSAFE_getByType(Image).props.source

      expect(imageSource).toBe(mockWalletIcon)
    })
  })

  describe('status resolution', () => {
    it('auto-derives different background for connected vs disconnected', () => {
      vi.mocked(useAppSelector).mockReturnValue({ type: 'walletconnect', walletIcon: mockWalletIcon })

      vi.mocked(useWalletConnectStatus).mockReturnValue(true)
      const connectedBg = getBadgeBg()

      vi.mocked(useWalletConnectStatus).mockReturnValue(false)
      const disconnectedBg = getBadgeBg()

      expect(connectedBg).not.toBe(disconnectedBg)
    })

    it('auto-derives error status for non-WC signer with walletIcon prop', () => {
      vi.mocked(useAppSelector).mockReturnValue({ type: 'private-key' })
      vi.mocked(useWalletConnectStatus).mockReturnValue(false)
      const nonWcBg = getBadgeBg({ walletIcon: mockWalletIcon })

      vi.mocked(useAppSelector).mockReturnValue({ type: 'walletconnect', walletIcon: mockWalletIcon })
      const explicitErrorBg = getBadgeBg({ status: 'error' })

      expect(nonWcBg).toBe(explicitErrorBg)
    })

    it('status prop overrides auto-derived status', () => {
      vi.mocked(useAppSelector).mockReturnValue({ type: 'walletconnect', walletIcon: mockWalletIcon })
      vi.mocked(useWalletConnectStatus).mockReturnValue(true)

      const autoConnectedBg = getBadgeBg()
      const explicitErrorBg = getBadgeBg({ status: 'error' })

      expect(explicitErrorBg).not.toBe(autoConnectedBg)
    })
  })

  describe('skipStatus', () => {
    it('omits status overlay badge', () => {
      vi.mocked(useAppSelector).mockReturnValue({ type: 'walletconnect', walletIcon: mockWalletIcon })
      vi.mocked(useWalletConnectStatus).mockReturnValue(true)

      const withStatus = renderBadge({ status: 'connected' })
      expect(withStatus.UNSAFE_queryAllByType(SafeFontIcon)).toHaveLength(1)
      withStatus.unmount()

      const withSkip = renderBadge({ skipStatus: true })
      expect(withSkip.UNSAFE_queryAllByType(SafeFontIcon)).toHaveLength(0)
    })
  })
})
