import type * as EthHashInfoModule from '@/components/common/EthHashInfo'
import type * as NamedAddressInfoModule from '@/components/common/NamedAddressInfo'
import type { Mock } from 'vitest'
import type { MessageItem } from '@safe-global/store/gateway/AUTO_GENERATED/messages'
import type Safe from '@safe-global/protocol-kit'
import { act, useState } from 'react'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { hexlify, zeroPadValue, toUtf8Bytes } from 'ethers'
import type { SafeState } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import SignMessage, { type SignMessageProps } from './SignMessage'
import SignMessageFlow from '.'

import * as useIsWrongChainHook from '@/hooks/useIsWrongChain'
import * as useIsSafeOwnerHook from '@/hooks/useIsSafeOwner'
import * as useWalletHook from '@/hooks/wallets/useWallet'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import * as useChainsHook from '@/hooks/useChains'
import * as sender from '@/services/safe-messages/safeMsgSender'
import * as onboard from '@/hooks/wallets/useOnboard'
import * as useSafeMessage from '@/hooks/messages/useSafeMessage'
import * as sdk from '@/hooks/coreSDK/safeCoreSDK'
import * as txSenderSdk from '@/services/tx/tx-sender/sdk'
import { render, fireEvent, waitFor } from '@/tests/test-utils'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import type { EIP1193Provider, WalletState, AppState, OnboardAPI } from '@web3-onboard/core'
import { generateSafeMessageHash } from '@safe-global/utils/utils/safe-messages'
import { chainBuilder } from '@/tests/builders/chains'
import { declaredAttributionBuilder } from '@/tests/builders/declaredAttribution'
import { http, HttpResponse } from 'msw'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { zeroPadBytes } from 'ethers'
import type { JsonRpcSigner } from 'ethers'
import { CGW_ERROR_FALLBACK, CGW_SAFE_UNAVAILABLE } from '@safe-global/utils/services/exceptions/gatewayErrors'
import { mapLedgerError } from '@/services/onboard/ledger-errors'
import type { Message } from '@safe-global/store/gateway/AUTO_GENERATED/messages'
import { SafeShieldProvider } from '@/features/safe-shield/public/components/SafeShieldProvider'
import type { ReactElement } from 'react'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { TxModalContext } from '@/components/tx-flow'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { initialState as initialSettings } from '@/store/settingsSlice'
import { AppRoutes } from '@/config/routes'

import * as useIsPinnedSafeHook from '@/hooks/useIsPinnedSafe'
import * as useTrustSafeHook from '@/features/myAccounts/public/hooks/useTrustSafe'

vi.mock('@/components/tx/ApprovalEditor/hooks/useApprovalInfos', () => ({
  useApprovalInfos: vi.fn(() => [[], undefined, false]),
}))

vi.mock('@/components/common/NamedAddressInfo', async () => {
  const actualEthHashInfo = await vi.importActual<typeof EthHashInfoModule>('@/components/common/EthHashInfo')

  const actualNamedAddressInfo = await vi.importActual<typeof NamedAddressInfoModule>(
    '@/components/common/NamedAddressInfo',
  )
  return {
    ...actualNamedAddressInfo,
    ...actualEthHashInfo,
  }
})

vi.mock('@/features/safe-shield/hooks/useRecipientAnalysis', async () => ({
  ...(await vi.importActual('@/features/safe-shield/hooks/useRecipientAnalysis')),
  useRecipientAnalysis: vi.fn(() => undefined),
}))
vi.mock('@/features/safe-shield/hooks/useCounterpartyAnalysis', async () => ({
  ...(await vi.importActual('@/features/safe-shield/hooks/useCounterpartyAnalysis')),
  useCounterpartyAnalysis: vi.fn(() => ({
    recipient: [undefined, undefined, false],
    contract: [undefined, undefined, false],
    deadlock: [undefined, undefined, false],
  })),
}))
vi.mock('@/features/safe-shield/hooks/useThreatAnalysis', async () => ({
  ...(await vi.importActual('@/features/safe-shield/hooks/useThreatAnalysis')),
  useThreatAnalysis: vi.fn(() => [undefined, undefined, false]),
}))

const mockedUseSafeShield = await import('@/features/safe-shield/public/hooks/useSafeShield')

const renderWithSafeShield = (ui: ReactElement) => {
  return render(<SafeShieldProvider>{ui}</SafeShieldProvider>)
}

const signMessageProps = ({
  message,
  ...overrides
}: Pick<SignMessageProps, 'message'> & Partial<SignMessageProps>): SignMessageProps => ({
  logoUri: 'www.fake.com/test.png',
  name: 'Test App',
  requestId: '123',
  declared: undefined,
  message,
  ...overrides,
})

const renderSignMessage = (props: Parameters<typeof signMessageProps>[0]) =>
  renderWithSafeShield(<SignMessage {...signMessageProps(props)} />)

const mockSafeShield = ({ needsRiskConfirmation = false, isRiskConfirmed = false } = {}) =>
  vi.spyOn(mockedUseSafeShield, 'useSafeShield').mockReturnValue({
    needsRiskConfirmation,
    isRiskConfirmed,
    setIsRiskConfirmed: vi.fn(),
    setRecipientAddresses: vi.fn(),
    setSafeMessage: vi.fn(),
    setSafeMessageHash: vi.fn(),
    setSafeTx: vi.fn(),
    safeTx: undefined,
    recipient: undefined,
    contract: undefined,
    threat: undefined,
    safeAnalysis: null,
    addToTrustedList: vi.fn(),
  } as unknown as ReturnType<typeof mockedUseSafeShield.useSafeShield>)

const mockProvider = {
  request: vi.fn,
} as unknown as EIP1193Provider

const mockOnboardState = {
  chains: [],
  walletModules: [],
  wallets: [
    {
      label: 'Wallet 1',
      icon: '',
      provider: mockProvider,
      chains: [{ id: '0x5', namespace: 'evm' }],
      accounts: [
        {
          address: '0x1234567890123456789012345678901234567890',
          ens: null,
          uns: null,
          balance: null,
        },
      ],
    },
  ] as unknown as WalletState[],
  accountCenter: {
    enabled: true,
  },
} as unknown as AppState

const mockOnboard = {
  connectWallet: vi.fn(),
  disconnectWallet: vi.fn(),
  setChain: vi.fn(),
  state: {
    select: (key: keyof AppState) => ({
      subscribe: (next: any) => {
        next(mockOnboardState[key])

        return {
          unsubscribe: vi.fn(),
        }
      },
    }),
    get: () => mockOnboardState,
  },
} as unknown as OnboardAPI

const extendedSafeInfo = {
  ...extendedSafeInfoBuilder().build(),
  version: '1.3.0',
  address: {
    value: zeroPadValue('0x01', 20),
  },
  chainId: '5',
  threshold: 2,
  deployed: true,
}

describe('SignMessage', () => {
  beforeAll(() => {
    vi.useFakeTimers({ shouldAdvanceTime: false })
  })

  beforeEach(() => {
    // Restore, not reset: a reset leaves a neutered spy in place, so a test
    // that spied on `safeMsgSender` would silently no-op the real producer for
    // every later test.
    vi.restoreAllMocks()

    vi.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
      safe: extendedSafeInfo,
      safeAddress: zeroPadValue('0x01', 20),
      safeError: undefined,
      safeLoading: false,
      safeLoaded: true,
    }))

    vi.spyOn(useIsWrongChainHook, 'default').mockImplementation(() => false)

    vi.spyOn(sdk, 'useSafeSDK').mockReturnValue({} as unknown as Safe)

    // Mock hooks for Safe Shield untrusted Safe check
    vi.spyOn(useIsPinnedSafeHook, 'default').mockImplementation(() => true)
    vi.spyOn(useTrustSafeHook, 'useTrustSafe').mockImplementation(() => ({ trustSafe: vi.fn() }))
  })

  describe('EIP-191 messages', () => {
    const EXAMPLE_MESSAGE = 'Hello world!'

    it('renders the (decoded) message', () => {
      const { getByText } = renderSignMessage({ message: hexlify(toUtf8Bytes(EXAMPLE_MESSAGE)) })

      expect(getByText(EXAMPLE_MESSAGE)).toBeInTheDocument()
    })

    it('displays the SafeMessage message', async () => {
      const { getByTestId, findByText } = renderSignMessage({ message: EXAMPLE_MESSAGE })

      // Hash details live inside a collapsed accordion that unmounts its content; expand it first
      fireEvent.click(getByTestId('message-details'))

      expect(await findByText('0xaa05af77f274774b8bdc7b61d98bc40da523dc2821fdea555f4d6aa413199bcc')).toBeInTheDocument()
    })

    it('generates the SafeMessage hash if not provided', async () => {
      const { getByTestId, findByText } = renderSignMessage({ message: EXAMPLE_MESSAGE })

      fireEvent.click(getByTestId('message-details'))

      expect(await findByText('0x73d0948ac608c5d00a6dd26dd396cce79b459307ea365f5a5bd5d3119c2d9708')).toBeInTheDocument()
    })

    it.each([
      {
        origin: 'from a Safe App request',
        requestId: '123',
        nextStep:
          'Keep this modal open until all signers confirm this message. Closing the modal will abort the signing request.',
      },
      {
        origin: 'without a Safe App request',
        requestId: undefined,
        nextStep: 'The signature will be submitted to the requesting app when the message is fully signed.',
      },
    ])('explains how confirmations are collected for a message $origin', async ({ requestId, nextStep }) => {
      const { getByText, findByText } = renderSignMessage({ message: EXAMPLE_MESSAGE, requestId })

      expect(await findByText('Collect all the confirmations')).toBeInTheDocument()
      expect(getByText(nextStep)).toBeInTheDocument()
    })

    it('titles the sign message flow "Confirm message"', async () => {
      const { findByTestId } = render(<SignMessageFlow {...signMessageProps({ message: EXAMPLE_MESSAGE })} />)

      expect(await findByTestId('modal-title')).toHaveTextContent('Confirm message')
    })

    it('leaves out the transaction note field', async () => {
      const { findByText, queryByLabelText } = render(
        <SignMessageFlow {...signMessageProps({ message: EXAMPLE_MESSAGE })} />,
      )

      expect(await findByText(EXAMPLE_MESSAGE)).toBeInTheDocument()
      expect(queryByLabelText('Note')).not.toBeInTheDocument()
    })
  })

  describe('EIP-712 messages', () => {
    const EXAMPLE_MESSAGE = {
      types: {
        EIP712Domain: [
          { name: 'name', type: 'string' },
          { name: 'version', type: 'string' },
          { name: 'chainId', type: 'uint256' },
          { name: 'verifyingContract', type: 'address' },
        ],
        Person: [
          { name: 'name', type: 'string' },
          { name: 'account', type: 'address' },
        ],
        Mail: [
          { name: 'from', type: 'Person' },
          { name: 'to', type: 'Person' },
          { name: 'contents', type: 'string' },
        ],
      },
      primaryType: 'Mail',
      domain: {
        name: 'EIP-1271 Example',
        version: '1.0',
        chainId: 5,
        verifyingContract: '0x0000000000000000000000000000000000000000',
      },
      message: {
        from: {
          name: 'Alice',
          account: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        },
        to: {
          name: 'Bob',
          account: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        },
        contents: 'Hello EIP-1271!',
      },
    }

    it('renders the message', () => {
      const { getByText } = renderSignMessage({ message: EXAMPLE_MESSAGE })

      Object.keys(EXAMPLE_MESSAGE.message).forEach((key) => {
        expect(getByText(`${key}(`, { exact: false })).toBeInTheDocument()
      })

      expect(getByText('Hello EIP-1271!', { exact: false })).toBeInTheDocument()
    })

    it('displays the SafeMessage message', async () => {
      const { getByTestId, findByText } = renderSignMessage({ message: EXAMPLE_MESSAGE })

      // Hash details live inside a collapsed accordion that unmounts its content; expand it first
      fireEvent.click(getByTestId('message-details'))

      expect(await findByText('0xd5ffe9f6faa9cc9294673fb161b1c7b3e0c98241e90a38fc6c451941f577fb19')).toBeInTheDocument()
    })

    it('generates the SafeMessage hash if not provided', async () => {
      const { getByTestId, findByText } = renderSignMessage({ message: EXAMPLE_MESSAGE })

      fireEvent.click(getByTestId('message-details'))

      expect(await findByText('0x10c926c4f417e445de3fddc7ad8c864f81b9c81881b88eba646015de10d21613')).toBeInTheDocument()
    })
  })

  it('proposes a message with its declared attribution if not already proposed', async () => {
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useWalletHook, 'default').mockReturnValue({} as ConnectedWallet)
    const declared = declaredAttributionBuilder().build()

    // Mock message not found
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/messages/:messageHash`, () => {
        return HttpResponse.error()
      }),
    )

    const { getByText, baseElement } = renderSignMessage({
      message: 'Hello world!',
      declared,
      origin: 'http://localhost:3000',
    })

    const proposalSpy = vi.spyOn(sender, 'dispatchSafeMsgProposal').mockImplementation(() => Promise.resolve())
    const mockMessageHash = '0x456'
    const msg = {
      type: 'MESSAGE',
      messageHash: mockMessageHash,
      confirmations: [
        {
          owner: {
            value: zeroPadValue('0x02', 20),
          },
        },
      ],
      confirmationsRequired: 2,
      confirmationsSubmitted: 1,
    } as unknown as MessageItem

    // Mock getSafeMessage response
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/messages/:messageHash`, () => {
        const msgWithoutType = { ...msg }
        delete (msgWithoutType as any).type
        return HttpResponse.json(msgWithoutType as Message)
      }),
    )

    const button = getByText('Sign')

    act(() => {
      fireEvent.click(button)
    })

    expect(proposalSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        safe: extendedSafeInfo,
        message: 'Hello world!',
        origin: 'http://localhost:3000',
        declared,
        //onboard: expect.anything(),
      }),
    )

    // Immediately refetches message and displays confirmation
    await waitFor(() => {
      expect(baseElement).toHaveTextContent('0x0000...0002')
      expect(baseElement).toHaveTextContent('1 of 2')
      expect(baseElement).toHaveTextContent('Confirmation #2')
    })
  })

  it('confirms the message if already proposed', async () => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
    vi.spyOn(useWalletHook, 'default').mockReturnValue({ provider: mockProvider } as unknown as ConnectedWallet)

    const messageText = 'Hello world!'
    const messageHash = generateSafeMessageHash(
      {
        version: '1.3.0',
        address: {
          value: zeroPadValue('0x01', 20),
        },
        chainId: '5',
      } as SafeState,
      messageText,
    )
    const msg = {
      type: 'MESSAGE',
      messageHash,
      confirmations: [
        {
          owner: {
            value: zeroPadValue('0x02', 20),
          },
        },
      ],
      confirmationsRequired: 2,
      confirmationsSubmitted: 1,
    } as unknown as MessageItem

    const newMsg = {
      ...msg,
      confirmations: [
        {
          owner: {
            value: zeroPadValue('0x02', 20),
          },
        },
        {
          owner: {
            value: zeroPadValue('0x03', 20),
          },
        },
      ],
      confirmationsRequired: 2,
      confirmationsSubmitted: 2,
      preparedSignature: '0x789',
    } as unknown as MessageItem

    // Mock getSafeMessage response
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/messages/:messageHash`, () => {
        const msgWithoutType = { ...newMsg }
        delete (msgWithoutType as any).type
        return HttpResponse.json(msgWithoutType as Message)
      }),
    )

    const useStatefulSafeMessage = () => {
      const [safeMessage, setSafeMessage] = useState<MessageItem | undefined>(msg)
      return [safeMessage, setSafeMessage, undefined] as const
    }
    vi.spyOn(useSafeMessage, 'default').mockImplementation(useStatefulSafeMessage)

    const { getByText } = renderSignMessage({ message: messageText })

    const confirmationSpy = vi.spyOn(sender, 'dispatchSafeMsgConfirmation').mockImplementation(() => Promise.resolve())

    const button = getByText('Sign')
    expect(button).toBeEnabled()

    act(() => {
      fireEvent.click(button)
    })

    expect(confirmationSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        safe: extendedSafeInfo,
        message: 'Hello world!',
        provider: expect.anything(),
      }),
    )

    await waitFor(() => {
      expect(getByText('Message successfully signed')).toBeInTheDocument()
    })
  })

  it('displays an error if no wallet is connected', () => {
    vi.spyOn(useWalletHook, 'default').mockReturnValue(null)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => false)
    vi.spyOn(useSafeMessage, 'default').mockImplementation(() => [undefined, vi.fn(), undefined])

    const { getByText } = renderSignMessage({ message: 'Hello world!', origin: 'http://localhost:3000' })

    expect(getByText('No wallet is connected.')).toBeInTheDocument()

    expect(getByText('Sign')).toBeDisabled()
  })

  it('displays a network switch warning if connected to the wrong chain', () => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
    vi.spyOn(useIsWrongChainHook, 'default').mockImplementation(() => true)
    vi.spyOn(useChainsHook, 'useCurrentChain').mockReturnValue(chainBuilder().build())
    vi.spyOn(useSafeMessage, 'default').mockImplementation(() => [undefined, vi.fn(), undefined])

    const { getByText, queryByText } = renderSignMessage({ message: 'Hello world!', origin: 'http://localhost:3000' })

    expect(getByText('Change your wallet network')).toBeInTheDocument()
    expect(queryByText('Sign')).toBeDisabled()
  })

  it('displays an error if not an owner', () => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useWalletHook, 'default').mockImplementation(
      () =>
        ({
          address: zeroPadValue('0x07', 20),
        }) as ConnectedWallet,
    )
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => false)
    vi.spyOn(useSafeMessage, 'default').mockImplementation(() => [undefined, vi.fn(), undefined])

    const { getByText } = renderSignMessage({ message: 'Hello world!', origin: 'http://localhost:3000' })

    expect(
      getByText("You are currently not a signer of this Safe account and won't be able to confirm this message."),
    ).toBeInTheDocument()

    expect(getByText('Sign')).toBeDisabled()
  })

  describe('a Safe as the signer', () => {
    const NEEDS_NEWER_SAFE = /Signing messages with a Safe signer needs Safe version 1.5.0 or newer/
    const signerAddress = zeroPadValue('0x08', 20)

    const mockSigner = ({ isConnectedSafe, version }: { isConnectedSafe: boolean; version: string }) => {
      vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue({
        address: signerAddress,
        provider: mockProvider,
      } as unknown as ConnectedWallet)
      vi.spyOn(useWalletHook, 'useSigner').mockReturnValue({
        address: signerAddress,
        chainId: '5',
        provider: mockProvider,
        isConnectedSafe,
      })
      vi.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: { ...extendedSafeInfo, version },
        safeAddress: zeroPadValue('0x01', 20),
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))
      vi.spyOn(useSafeMessage, 'default').mockImplementation(() => [undefined, vi.fn(), undefined])
    }

    const renderForSigner = () => renderSignMessage({ message: 'Hello world!', origin: 'http://localhost:3000' })

    it('blocks signing for a Safe signer on a Safe below 1.5.0', () => {
      mockSigner({ isConnectedSafe: true, version: '1.4.1+L2' })

      const { getByText } = renderForSigner()

      expect(getByText(NEEDS_NEWER_SAFE)).toBeInTheDocument()
      expect(getByText('Sign')).toBeDisabled()
    })

    it.each([
      { signer: 'a Safe signer', isConnectedSafe: true, version: '1.5.0' },
      { signer: 'an EOA signer', isConnectedSafe: false, version: '1.4.1+L2' },
    ])('does not block $signer on a Safe $version', ({ isConnectedSafe, version }) => {
      mockSigner({ isConnectedSafe, version })

      const { queryByText } = renderForSigner()

      expect(queryByText(NEEDS_NEWER_SAFE)).not.toBeInTheDocument()
    })

    it('proposes the message with the address of the signer Safe, so its signature is sent as a contract signature', () => {
      mockSigner({ isConnectedSafe: true, version: '1.5.0' })
      const proposalSpy = vi.spyOn(sender, 'dispatchSafeMsgProposal').mockImplementation(() => Promise.resolve())

      const { getByText } = renderForSigner()
      act(() => {
        fireEvent.click(getByText('Sign'))
      })

      expect(proposalSpy).toHaveBeenCalledWith(expect.objectContaining({ safeSignerAddress: signerAddress }))
    })

    it('confirms a message that another owner proposed with the address of the signer Safe', () => {
      mockSigner({ isConnectedSafe: true, version: '1.5.0' })
      const proposedMessage = {
        type: 'MESSAGE',
        messageHash: '0x456',
        confirmations: [{ owner: { value: zeroPadValue('0x02', 20) } }],
        confirmationsRequired: 2,
        confirmationsSubmitted: 1,
      } as unknown as MessageItem
      vi.spyOn(useSafeMessage, 'default').mockImplementation(() => [proposedMessage, vi.fn(), undefined])
      const confirmationSpy = vi
        .spyOn(sender, 'dispatchSafeMsgConfirmation')
        .mockImplementation(() => Promise.resolve())

      const { getByText } = renderForSigner()
      act(() => {
        fireEvent.click(getByText('Sign'))
      })

      expect(confirmationSpy).toHaveBeenCalledWith(expect.objectContaining({ safeSignerAddress: signerAddress }))
    })
  })

  it('displays a success message if the message has already been signed', async () => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
    vi.spyOn(useWalletHook, 'default').mockImplementation(
      () =>
        ({
          address: zeroPadValue('0x02', 20),
        }) as ConnectedWallet,
    )
    const messageText = 'Hello world!'
    const messageHash = generateSafeMessageHash(
      {
        version: '1.3.0',
        address: {
          value: zeroPadValue('0x01', 20),
        },
        chainId: '5',
      } as SafeState,
      messageText,
    )
    const msg = {
      type: 'MESSAGE',
      messageHash,
      confirmations: [
        {
          owner: {
            value: zeroPadValue('0x02', 20),
          },
        },
      ],
      confirmationsRequired: 2,
      confirmationsSubmitted: 1,
    } as unknown as MessageItem

    vi.spyOn(useSafeMessage, 'default').mockReturnValue([msg, vi.fn(), undefined])

    const { getByText } = renderSignMessage({ message: messageText })

    await waitFor(() => {
      expect(getByText('Your connected wallet has already signed this message.')).toBeInTheDocument()

      expect(getByText('Sign')).toBeDisabled()
    })
  })

  it('displays an error if the message could not be proposed', async () => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useWalletHook, 'default').mockImplementation(
      () =>
        ({
          address: zeroPadValue('0x03', 20),
        }) as ConnectedWallet,
    )

    vi.spyOn(useSafeMessage, 'default').mockReturnValue([undefined, vi.fn(), undefined])

    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)

    // Mock message not found
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/messages/:messageHash`, () => {
        return HttpResponse.error()
      }),
    )

    const proposalSpy = vi
      .spyOn(sender, 'dispatchSafeMsgProposal')
      .mockImplementation(() => Promise.reject(new Error('Test error')))

    const { getByText } = renderSignMessage({ message: 'Hello world!', origin: 'http://localhost:3000' })

    const button = getByText('Sign')
    expect(button).not.toBeDisabled()

    act(() => {
      fireEvent.click(button)
    })

    await waitFor(() => {
      expect(proposalSpy).toHaveBeenCalled()
      expect(getByText('Error confirming the message. Try again.')).toBeInTheDocument()
    })
  })

  it('displays an error if the message could not be confirmed', async () => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
    vi.spyOn(useWalletHook, 'default').mockImplementation(
      () =>
        ({
          address: zeroPadValue('0x03', 20),
        }) as ConnectedWallet,
    )

    const messageText = 'Hello world!'
    const messageHash = generateSafeMessageHash(
      {
        version: '1.3.0',
        address: {
          value: zeroPadValue('0x01', 20),
        },
        chainId: '5',
      } as SafeState,
      messageText,
    )
    const msg = {
      type: 'MESSAGE',
      messageHash,
      confirmations: [
        {
          owner: {
            value: zeroPadValue('0x02', 20),
          },
        },
      ],
      confirmationsRequired: 2,
      confirmationsSubmitted: 1,
    } as unknown as MessageItem

    // Mock getSafeMessage response
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/messages/:messageHash`, () => {
        const msgWithoutType = { ...msg }
        delete (msgWithoutType as any).type
        return HttpResponse.json(msgWithoutType as Message)
      }),
    )

    vi.spyOn(useSafeMessage, 'default').mockReturnValue([msg, vi.fn(), undefined])

    const { getByText } = renderSignMessage({ message: messageText })

    await act(async () => {
      Promise.resolve()
    })

    const confirmationSpy = vi
      .spyOn(sender, 'dispatchSafeMsgConfirmation')
      .mockImplementation(() => Promise.reject(new Error('Error confirming')))

    const button = getByText('Sign')

    expect(button).toBeEnabled()

    act(() => {
      fireEvent.click(button)
    })

    await waitFor(() => {
      expect(confirmationSpy).toHaveBeenCalled()
      expect(getByText('Error confirming the message. Try again.')).toBeInTheDocument()
    })
  })

  it('disables the Sign button while signing and enables it again after an error', async () => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
    vi.spyOn(useWalletHook, 'default').mockImplementation(
      () => ({ address: zeroPadValue('0x03', 20) }) as ConnectedWallet,
    )
    const msg = {
      type: 'MESSAGE',
      messageHash: '0x456',
      confirmations: [{ owner: { value: zeroPadValue('0x02', 20) } }],
      confirmationsRequired: 2,
      confirmationsSubmitted: 1,
    } as unknown as MessageItem
    vi.spyOn(useSafeMessage, 'default').mockReturnValue([msg, vi.fn(), undefined])

    let rejectConfirmation: (error: Error) => void = () => {}
    vi.spyOn(sender, 'dispatchSafeMsgConfirmation').mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectConfirmation = reject
        }),
    )

    const { getByText } = renderSignMessage({ message: 'Hello world!' })

    await act(() => Promise.resolve())

    expect(getByText('Sign')).toBeEnabled()

    act(() => {
      fireEvent.click(getByText('Sign'))
    })

    expect(getByText('Sign')).toBeDisabled()

    await act(async () => {
      rejectConfirmation(new Error('Error confirming'))
    })

    await waitFor(() => expect(getByText('Error confirming the message. Try again.')).toBeInTheDocument())
    expect(getByText('Sign')).toBeEnabled()
  })

  type PendingConfirmation = { resolve: () => void; reject: (error: Error) => void }

  it.each<[string, (settle: PendingConfirmation) => void]>([
    ['succeeds', ({ resolve }) => resolve()],
    ['fails', ({ reject }) => reject(new Error('Error confirming'))],
  ])('starts a second sign request afresh and ignores the first one when it %s', async (_, settleFirst) => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
    vi.spyOn(useWalletHook, 'default').mockImplementation(
      () => ({ address: zeroPadValue('0x03', 20) }) as ConnectedWallet,
    )
    const msg = {
      type: 'MESSAGE',
      messageHash: '0x456',
      confirmations: [{ owner: { value: zeroPadValue('0x02', 20) } }],
      confirmationsRequired: 2,
      confirmationsSubmitted: 1,
    } as unknown as MessageItem
    vi.spyOn(useSafeMessage, 'default').mockReturnValue([msg, vi.fn(), undefined])
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/messages/:messageHash`, () =>
        HttpResponse.json({
          messageHash: '0x456',
          confirmations: [
            { owner: { value: zeroPadValue('0x02', 20) } },
            { owner: { value: zeroPadValue('0x03', 20) } },
          ],
          confirmationsRequired: 2,
          confirmationsSubmitted: 2,
          preparedSignature: '0x789',
        } as unknown as Message),
      ),
    )

    let firstConfirmation: PendingConfirmation = { resolve: () => {}, reject: () => {} }
    vi.spyOn(sender, 'dispatchSafeMsgConfirmation').mockImplementation(
      () =>
        new Promise<void>((resolve, reject) => {
          firstConfirmation = { resolve, reject }
        }),
    )
    const setTxFlow = vi.fn()
    const renderFlow = (requestId: string) => (
      <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: vi.fn() }}>
        <SignMessageFlow {...signMessageProps({ message: 'Hello world!', requestId })} />
      </TxModalContext.Provider>
    )

    const { getByText, queryByText, rerender } = render(renderFlow('1'))
    await act(() => Promise.resolve())

    act(() => {
      fireEvent.click(getByText('Sign'))
    })

    expect(getByText('Sign')).toBeDisabled()

    rerender(renderFlow('2'))

    expect(getByText('Sign')).toBeEnabled()

    await act(async () => {
      settleFirst(firstConfirmation)
    })
    await act(() => vi.advanceTimersByTimeAsync(5_000))

    expect(setTxFlow).not.toHaveBeenCalled()
    expect(queryByText('Error confirming the message. Try again.')).not.toBeInTheDocument()
    expect(getByText('Sign')).toBeEnabled()
  })

  it('shows all signatures and success message if message has already been signed', async () => {
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
    vi.spyOn(useWalletHook, 'default').mockImplementation(
      () =>
        ({
          address: zeroPadValue('0x03', 20),
        }) as ConnectedWallet,
    )

    const messageText = 'Hello world!'
    const messageHash = generateSafeMessageHash(
      {
        version: '1.3.0',
        address: {
          value: zeroPadValue('0x01', 20),
        },
        chainId: '5',
      } as SafeState,
      messageText,
    )
    const msg = {
      type: 'MESSAGE',
      messageHash,
      confirmations: [
        {
          owner: {
            value: zeroPadValue('0x02', 20),
          },
        },
        {
          owner: {
            value: zeroPadValue('0x03', 20),
          },
        },
      ],
      confirmationsRequired: 2,
      confirmationsSubmitted: 2,
      preparedSignature: '0x678',
    } as unknown as MessageItem

    vi.spyOn(useSafeMessage, 'default').mockReturnValue([msg, vi.fn(), undefined])

    // Mock getSafeMessage response
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/messages/:messageHash`, () => {
        const msgWithoutType = { ...msg }
        delete (msgWithoutType as any).type
        return HttpResponse.json(msgWithoutType as Message)
      }),
    )

    const { getByText } = renderSignMessage({ message: messageText })

    await waitFor(() => {
      expect(getByText('Message successfully signed')).toBeInTheDocument()
    })
  })

  describe('Safe Shield integration', () => {
    const EXAMPLE_EIP712_MESSAGE = {
      types: {
        EIP712Domain: [
          { name: 'name', type: 'string' },
          { name: 'version', type: 'string' },
          { name: 'chainId', type: 'uint256' },
          { name: 'verifyingContract', type: 'address' },
        ],
        Person: [
          { name: 'name', type: 'string' },
          { name: 'wallet', type: 'address' },
        ],
      },
      primaryType: 'Person',
      domain: {
        name: 'Test Dapp',
        version: '1.0',
        chainId: 5,
        verifyingContract: '0x0000000000000000000000000000000000000000',
      },
      message: {
        name: 'Alice',
        wallet: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      },
    }

    let mockSetSafeMessage: Mock
    let mockSafeTxContext: SafeTxContextParams

    beforeEach(() => {
      vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
      vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
      vi.spyOn(useWalletHook, 'default').mockReturnValue({} as ConnectedWallet)
      vi.spyOn(useSafeMessage, 'default').mockImplementation(() => [undefined, vi.fn(), undefined])

      mockSetSafeMessage = vi.fn()
      mockSafeTxContext = {
        safeTx: undefined,
        setSafeTx: vi.fn(),
        safeMessage: undefined,
        setSafeMessage: mockSetSafeMessage,
        safeMessageHash: undefined,
        setSafeMessageHash: vi.fn(),
        safeTxError: undefined,
        setSafeTxError: vi.fn(),
        nonce: undefined,
        setNonce: vi.fn(),
        nonceNeeded: true,
        setNonceNeeded: vi.fn(),
        safeTxGas: undefined,
        setSafeTxGas: vi.fn(),
        txOrigin: undefined,
        setTxOrigin: vi.fn(),
        isReadOnly: false,
        feeGasToken: undefined,
        setFeeGasToken: vi.fn(),
      }
    })

    it('sets EIP-712 message in SafeTxContext for threat analysis', async () => {
      let capturedSafeMessage: any = undefined
      mockSetSafeMessage.mockImplementation((msg) => {
        capturedSafeMessage = msg
      })

      const { getByText } = render(
        <SafeTxContext.Provider value={mockSafeTxContext}>
          <SafeShieldProvider>
            <SignMessage {...signMessageProps({ message: EXAMPLE_EIP712_MESSAGE })} />
          </SafeShieldProvider>
        </SafeTxContext.Provider>,
      )

      await waitFor(() => {
        expect(getByText('Alice')).toBeInTheDocument()
      })

      expect(mockSetSafeMessage).toHaveBeenCalled()
      expect(capturedSafeMessage).toEqual(EXAMPLE_EIP712_MESSAGE)
    })

    it('clears SafeTxContext for plain text messages (not EIP-712)', async () => {
      const { getByText } = render(
        <SafeTxContext.Provider value={mockSafeTxContext}>
          <SafeShieldProvider>
            <SignMessage {...signMessageProps({ message: 'Hello world!' })} />
          </SafeShieldProvider>
        </SafeTxContext.Provider>,
      )

      await waitFor(() => {
        expect(getByText('Hello world!')).toBeInTheDocument()
      })

      expect(mockSetSafeMessage).toHaveBeenCalledWith(undefined)
    })

    it('disables Sign button when risk confirmation is needed but not confirmed', async () => {
      mockSafeShield({ needsRiskConfirmation: true, isRiskConfirmed: false })

      const { getByText } = renderSignMessage({ message: 'Hello world!' })

      await waitFor(() => {
        expect(getByText('Sign')).toBeDisabled()
      })
    })

    it('enables Sign button when risk is confirmed', async () => {
      mockSafeShield({ needsRiskConfirmation: true, isRiskConfirmed: true })

      const { getByText } = renderSignMessage({ message: 'Hello world!' })

      await waitFor(() => {
        expect(getByText('Sign')).toBeEnabled()
      })
    })

    it('blocks signing a blind-signing payload while blind signing is off', async () => {
      mockSafeShield()

      const { findByText, getByRole, getByText } = render(
        <SignMessage {...signMessageProps({ message: '0x0000000' })} />,
      )

      expect(await findByText(/This request involves/)).toBeInTheDocument()
      expect(getByText(/If you wish to proceed, you must first/)).toBeInTheDocument()
      expect(getByRole('link', { name: 'enable blind signing' })).toHaveAttribute(
        'href',
        expect.stringContaining(AppRoutes.settings.security),
      )
      expect(getByText('Sign')).toBeDisabled()
    })

    it('warns but allows signing a blind-signing payload once blind signing is on', async () => {
      const blindSigningOn = {
        settings: { ...initialSettings, signing: { ...initialSettings.signing, blindSigning: true } },
      }
      mockSafeShield()

      const { findByText, getByText } = render(<SignMessage {...signMessageProps({ message: '0x0000000' })} />, {
        initialReduxState: blindSigningOn,
      })

      expect(await findByText(/Proceed with caution\./)).toBeInTheDocument()
      await waitFor(() => expect(getByText('Sign')).toBeEnabled())
    })

    it('shows RiskConfirmation checkbox when threat is detected', async () => {
      mockSafeShield({ needsRiskConfirmation: true, isRiskConfirmed: false })

      const { getByTestId, getByText } = renderSignMessage({ message: 'Hello world!' })

      await waitFor(() => {
        expect(getByTestId('risk-confirmation-checkbox')).toBeInTheDocument()
        expect(getByText('I understand the risks and would like to proceed with this message.')).toBeInTheDocument()
      })
    })
  })

  describe('CGW response states (WA-3502)', () => {
    const EXAMPLE_MESSAGE = 'Hello world!'

    const renderPendingConfirmation = () => {
      mockSafeShield()
      vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockImplementation(() => true)
      vi.spyOn(useWalletHook, 'default').mockImplementation(
        () =>
          ({
            label: 'Wallet 1',
            chainId: '5',
            address: zeroPadValue('0x03', 20),
            provider: mockProvider,
          }) as ConnectedWallet,
      )
      vi.spyOn(txSenderSdk, 'getAssertedChainSigner').mockResolvedValue({
        signTypedData: vi.fn().mockResolvedValue(`${zeroPadBytes('0x0456', 64)}1c`),
      } as unknown as JsonRpcSigner)

      const messageHash = generateSafeMessageHash(extendedSafeInfo as SafeState, EXAMPLE_MESSAGE)
      const msg = {
        type: 'MESSAGE',
        messageHash,
        confirmations: [{ owner: { value: zeroPadValue('0x02', 20) } }],
        confirmationsRequired: 2,
        confirmationsSubmitted: 1,
      } as unknown as MessageItem

      vi.spyOn(useSafeMessage, 'default').mockReturnValue([msg, vi.fn(), undefined])

      return renderSignMessage({ message: EXAMPLE_MESSAGE, requestId: undefined })
    }

    const mockConfirmationResponse = (response: () => HttpResponse) =>
      server.use(http.post(`${GATEWAY_URL}/v1/chains/:chainId/messages/:messageHash/signatures`, response))

    it.each([
      [502, CGW_ERROR_FALLBACK],
      [429, CGW_ERROR_FALLBACK],
      [422, CGW_ERROR_FALLBACK],
      [451, CGW_SAFE_UNAVAILABLE],
    ])('renders the agreed copy for a %s, with no support code', async (status, copy) => {
      mockConfirmationResponse(() => HttpResponse.json({ message: 'Example error' }, { status }))

      const { getByText, queryByTestId } = renderPendingConfirmation()

      fireEvent.click(getByText('Sign'))

      await waitFor(() => expect(getByText(copy)).toBeInTheDocument())

      expect(queryByTestId('error-details')).not.toBeInTheDocument()
    })

    it('never renders a stringified error object', async () => {
      mockConfirmationResponse(() => HttpResponse.json({ message: 'Example error' }, { status: 502 }))

      const { getByText, getByTestId } = renderPendingConfirmation()

      fireEvent.click(getByText('Sign'))

      await waitFor(() => expect(getByTestId('error-message')).toBeInTheDocument())

      expect(getByTestId('error-message').textContent).not.toContain('[object Object]')
    })

    it('never renders a gateway HTML error page', async () => {
      mockConfirmationResponse(
        () =>
          new HttpResponse('<html><head><title>502 Bad Gateway</title></head><body>nginx</body></html>', {
            status: 502,
            headers: { 'Content-Type': 'text/html' },
          }),
      )

      const { getByText, getByTestId } = renderPendingConfirmation()

      fireEvent.click(getByText('Sign'))

      await waitFor(() => expect(getByText(CGW_ERROR_FALLBACK)).toBeInTheDocument())

      expect(getByTestId('error-message').textContent).not.toContain('nginx')
    })

    it('translates a Ledger device failure and withholds its raw details', async () => {
      const cause = mapLedgerError({
        _tag: 'InvalidStatusWordError',
        originalError: new Error('no signature returned'),
      })
      const error = Object.assign(
        new Error(`An unknown RPC error occurred.\n\nDetails: ${cause.message}\n\nVersion: viem@2.52.2`),
        { cause },
      )

      const { getByText, getByTestId } = renderPendingConfirmation()
      vi.spyOn(sender, 'dispatchSafeMsgConfirmation').mockRejectedValue(error)

      fireEvent.click(getByText('Sign'))

      await waitFor(() => expect(getByText('Your Ledger could not complete the request.')).toBeInTheDocument())

      const alert = getByTestId('error-message').textContent
      expect(alert).not.toContain('viem@')
      expect(alert).not.toContain('InvalidStatusWordError')
      expect(alert).not.toContain('Details:')
    })

    it('does not offer a retry the copy rules prohibit', async () => {
      mockConfirmationResponse(() => HttpResponse.json({ message: 'Example error' }, { status: 502 }))

      const { getByText, getByTestId } = renderPendingConfirmation()

      fireEvent.click(getByText('Sign'))

      await waitFor(() => expect(getByTestId('error-message')).toBeInTheDocument())

      expect(getByTestId('error-message').textContent).not.toContain('Please')
    })
  })
})
