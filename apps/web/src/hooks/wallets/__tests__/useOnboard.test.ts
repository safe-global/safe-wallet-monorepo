import { faker } from '@faker-js/faker'
import type { EIP1193Provider, OnboardAPI, WalletState } from '@web3-onboard/core'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { connectWallet, getConnectedWallet, switchWallet, trackWalletType, useInitOnboard } from '../useOnboard'
import { trackEvent } from '@/services/analytics'
import { localItem } from '@/services/local-storage/local'
import { chainBuilder } from '@/tests/builders/chains'
import { act, advanceClock, renderHook, waitFor } from '@/tests/test-utils'

// mock wallets
jest.mock('@/hooks/wallets/wallets', () => ({
  getSupportedWallets: jest.fn(() => []),
}))
jest.mock('@/services/onboard', () => ({ createOnboard: jest.fn() }))
jest.mock('@/hooks/useChains')
jest.mock('@/utils/wallets', () => ({
  ...jest.requireActual('@/utils/wallets'),
  isWalletUnlocked: jest.fn(),
}))

const mockCreateOnboard = jest.requireMock('@/services/onboard').createOnboard as jest.Mock
const mockUseChains = jest.requireMock('@/hooks/useChains').default as jest.Mock
const mockUseCurrentChain = jest.requireMock('@/hooks/useChains').useCurrentChain as jest.Mock
const mockIsWalletUnlocked = jest.requireMock('@/utils/wallets').isWalletUnlocked as jest.Mock

// mock analytics - using jest.requireActual to avoid hoisting issues
jest.mock('@/services/analytics/events/wallet', () => ({
  WALLET_EVENTS: {
    CONNECT: { action: 'connect_wallet' },
    WALLET_CONNECT: { action: 'wallet_connect' },
  },
}))
jest.mock('@/services/analytics/mixpanel-events', () => ({
  ...jest.requireActual('@/services/analytics/mixpanel-events'),
  MixpanelEventParams: {
    EOA_WALLET_LABEL: 'EOA Wallet Label',
    EOA_WALLET_ADDRESS: 'EOA Wallet Address',
    EOA_WALLET_NETWORK: 'EOA Wallet Network',
  },
}))
jest.mock('@/services/analytics', () => ({
  ...(
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
}))

describe('useOnboard', () => {
  describe('getConnectedWallet', () => {
    it('returns the connected wallet', () => {
      const wallets = [
        {
          label: 'Wallet 1',
          icon: 'wallet1.svg',
          provider: null as unknown as EIP1193Provider,
          chains: [{ id: '0x4', namespace: 'evm' }],
          accounts: [
            {
              address: '0x1234567890123456789012345678901234567890',
              ens: {
                name: 'test.eth',
              },
              uns: null,
              balance: {
                ETH: '0.002346456767547',
              },
            },
          ],
        },
        {
          label: 'Wallet 2',
          icon: 'wallet2.svg',
          provider: null as unknown as EIP1193Provider,
          chains: [{ id: '0x100', namespace: 'evm' }],
          accounts: [
            {
              address: '0x2',
              ens: null,
              uns: null,
              balance: null,
            },
          ],
        },
      ] as unknown as WalletState[]

      expect(getConnectedWallet(wallets)).toEqual({
        label: 'Wallet 1',
        icon: 'wallet1.svg',
        address: '0x1234567890123456789012345678901234567890',
        provider: wallets[0].provider,
        chainId: '4',
        ens: 'test.eth',
        balance: '0.00235 ETH',
        isProposer: false,
      })
    })

    it('should return null if the address is invalid', () => {
      const wallets = [
        {
          label: 'Wallet 1',
          icon: 'wallet1.svg',
          provider: null as unknown as EIP1193Provider,
          chains: [{ id: '0x4', namespace: 'evm' }],
          accounts: [
            {
              address: '0xinvalid',
              ens: null,
              uns: null,
              balance: null,
            },
          ],
        },
      ] as unknown as WalletState[]

      expect(getConnectedWallet(wallets)).toBeNull()
    })
  })

  describe('switchWallet', () => {
    it('should not disconnect the wallet if new wallet connects', async () => {
      const mockNewState = [
        {
          accounts: [
            {
              address: faker.finance.ethereumAddress(),
              ens: undefined,
            },
          ],
          chains: [
            {
              id: '5',
            },
          ],
          label: 'MetaMask',
        },
      ]

      const mockOnboard = {
        state: {
          get: jest.fn().mockReturnValue({
            wallets: [
              {
                accounts: [
                  {
                    address: faker.finance.ethereumAddress(),
                    ens: undefined,
                  },
                ],
                chains: [
                  {
                    id: '5',
                  },
                ],
                label: 'Wallet Connect',
              },
            ],
          }),
        },
        connectWallet: jest.fn().mockResolvedValue(mockNewState),
        disconnectWallet: jest.fn(),
      }

      await switchWallet(mockOnboard as unknown as OnboardAPI)

      expect(mockOnboard.connectWallet).toHaveBeenCalled()
      expect(mockOnboard.disconnectWallet).not.toHaveBeenCalled()
    })
  })

  describe('trackWalletType', () => {
    beforeEach(() => {
      ;(trackEvent as jest.Mock).mockClear()
    })

    it('should track wallet connection with proper Mixpanel parameters', () => {
      const wallet = {
        label: 'MetaMask',
        chainId: '1',
        address: '0x1234567890123456789012345678901234567890',
        provider: {} as any,
      }

      const configs = [
        {
          chainId: '1',
          chainName: 'Ethereum',
        },
      ] as Chain[]

      trackWalletType(wallet, configs)

      expect(trackEvent).toHaveBeenCalledWith(
        { action: 'connect_wallet', label: 'MetaMask' },
        {
          'EOA Wallet Label': 'MetaMask',
          'EOA Wallet Address': '0x1234567890123456789012345678901234567890',
          'EOA Wallet Network': 'Ethereum',
        },
      )
    })

    it('should use fallback network name when chain not found', () => {
      const wallet = {
        label: 'MetaMask',
        chainId: '999',
        address: '0x1234567890123456789012345678901234567890',
        provider: {} as any,
      }

      const configs = [
        {
          chainId: '1',
          chainName: 'Ethereum',
        },
      ] as Chain[]

      trackWalletType(wallet, configs)

      expect(trackEvent).toHaveBeenCalledWith(
        { action: 'connect_wallet', label: 'MetaMask' },
        {
          'EOA Wallet Label': 'MetaMask',
          'EOA Wallet Address': '0x1234567890123456789012345678901234567890',
          'EOA Wallet Network': 'Chain 999',
        },
      )
    })

    it('should track additional WalletConnect event for WC wallets', () => {
      const wallet = {
        label: 'WalletConnect',
        chainId: '1',
        address: '0x1234567890123456789012345678901234567890',
        provider: {
          connector: {
            session: {
              peer: {
                metadata: {
                  name: 'Trust Wallet',
                },
              },
            },
          },
        } as any,
      }

      const configs = [
        {
          chainId: '1',
          chainName: 'Ethereum',
        },
      ] as Chain[]

      trackWalletType(wallet, configs)

      expect(trackEvent).toHaveBeenCalledTimes(2)
      expect(trackEvent).toHaveBeenNthCalledWith(2, {
        action: 'wallet_connect',
        label: 'Trust Wallet',
      })
    })
  })

  describe('useInitOnboard', () => {
    const LAST_WALLET = 'WalletConnect'
    const SILENT_RECONNECT = { autoSelect: { label: LAST_WALLET, disableModals: true } }
    const RECONNECT_TIME_LIMIT_MS = 3_000
    const chain = chainBuilder().build()
    const pendingConnects: Array<() => void> = []
    const onboardConnect = jest.fn<Promise<WalletState[]>, [Parameters<OnboardAPI['connectWallet']>[0]?]>(
      () => new Promise((resolve) => pendingConnects.push(() => resolve([]))),
    )
    const onboard = {
      connectWallet: onboardConnect,
      state: {
        actions: { setWalletModules: jest.fn() },
        select: () => ({ subscribe: () => ({ unsubscribe: jest.fn() }) }),
      },
    } as unknown as OnboardAPI

    beforeEach(() => {
      localStorage.clear()
      onboardConnect.mockClear()
      mockIsWalletUnlocked.mockReset()
      mockCreateOnboard.mockReturnValue(onboard)
      mockUseChains.mockReturnValue({ configs: [chain] })
      mockUseCurrentChain.mockReturnValue(chain)
    })

    afterEach(async () => {
      await act(async () => pendingConnects.splice(0).forEach((settle) => settle()))
    })

    it('ignores a manual connect while the reconnect of the last wallet is within its time limit', async () => {
      localItem<string>('lastWallet').set(LAST_WALLET)
      mockIsWalletUnlocked.mockResolvedValue(true)
      renderHook(() => useInitOnboard())
      await waitFor(() => expect(onboardConnect).toHaveBeenCalledWith(SILENT_RECONNECT))

      void connectWallet(onboard)

      expect(onboardConnect).toHaveBeenCalledTimes(1)
    })

    it('opens the connect modal when the reconnect of the last wallet does not settle within its time limit', async () => {
      localItem<string>('lastWallet').set(LAST_WALLET)
      mockIsWalletUnlocked.mockResolvedValue(true)
      renderHook(() => useInitOnboard())
      await waitFor(() => expect(onboardConnect).toHaveBeenCalledWith(SILENT_RECONNECT))
      await advanceClock(RECONNECT_TIME_LIMIT_MS)

      void connectWallet(onboard)

      expect(onboardConnect).toHaveBeenLastCalledWith(undefined)
    })

    it('does not reconnect the last wallet while a manual connect is open', async () => {
      localItem<string>('lastWallet').set(LAST_WALLET)
      let unlockWallet: (isUnlocked: boolean) => void = () => {}
      mockIsWalletUnlocked.mockReturnValue(new Promise((resolve) => (unlockWallet = resolve)))
      renderHook(() => useInitOnboard())
      await waitFor(() => expect(mockIsWalletUnlocked).toHaveBeenCalledWith(LAST_WALLET))
      void connectWallet(onboard)

      await act(async () => unlockWallet(true))

      expect(onboardConnect).not.toHaveBeenCalledWith(SILENT_RECONNECT)
    })
  })
})
