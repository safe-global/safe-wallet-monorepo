import type { ReactNode } from 'react'
import { act, render, waitFor } from '@/tests/test-utils'
import type { SafeTransaction } from '@safe-global/types-kit'
import ReviewTokenTransfer from '../ReviewTokenTransfer'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import * as useTrustedTokenBalances from '@/hooks/loadables/useTrustedTokenBalances'
import * as txSender from '@/services/tx/tx-sender/create'
import { TokenType } from '@safe-global/store/gateway/types'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import {
  TokenTransferType,
  type MultiTokenTransferParams,
} from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import type Safe from '@safe-global/protocol-kit'
import { faker } from '@faker-js/faker'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { SafeScopeContextValue } from '@safe-global/views/components/tx-flow/safe-scope/types'
import { safeScopeContextFor } from '@/tests/mocks/safeScope'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'

jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const USDC_ADDRESS = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'

describe('ReviewTokenTransfer', () => {
  const mockSetSafeTx = jest.fn()
  const mockSetSafeTxError = jest.fn()
  const mockSetNonce = jest.fn()

  const mockParams: MultiTokenTransferParams = {
    recipients: [
      {
        recipient: '0x1234567890123456789012345678901234567890',
        tokenAddress: USDC_ADDRESS,
        amount: '100',
      },
    ],
    type: TokenTransferType.multiSig,
  }

  const mockBalances = {
    fiatTotal: '1000',
    items: [
      {
        balance: '1000000000000000000',
        tokenInfo: {
          address: ZERO_ADDRESS,
          decimals: 18,
          logoUri: '',
          name: 'Ether',
          symbol: 'ETH',
          type: TokenType.NATIVE_TOKEN,
        },
        fiatBalance: '1000',
        fiatConversion: '1000',
      },
      {
        balance: '1000000000',
        tokenInfo: {
          address: USDC_ADDRESS,
          decimals: 6,
          logoUri: '',
          name: 'USD Coin',
          symbol: 'USDC',
          type: TokenType.ERC20,
        },
        fiatBalance: '1000',
        fiatConversion: '1',
      },
    ],
  }

  const useTrustedTokenBalancesSpy = jest.spyOn(useTrustedTokenBalances, 'useTrustedTokenBalances')
  const realCreateMultiSendCallOnlyTx = txSender.createMultiSendCallOnlyTx
  const createMultiSendCallOnlyTxSpy = jest.spyOn(txSender, 'createMultiSendCallOnlyTx')

  beforeEach(() => {
    jest.clearAllMocks()
    // Some tests stub the build with a pending promise; the next test must build for real again
    createMultiSendCallOnlyTxSpy.mockImplementation(realCreateMultiSendCallOnlyTx)
    useTrustedTokenBalancesSpy.mockReturnValue([mockBalances, undefined, false])
  })

  afterEach(() => act(() => setSafeSDK(undefined)))

  const withSafeSDK = () => setSafeSDK(safeSDKCreating(safeTxBuilder().build()))

  const renderComponent = (params = mockParams, txNonce?: number, scope?: SafeScopeContextValue) =>
    render(
      <SafeScopeContext.Provider value={scope}>
        <SafeTxContext.Provider
          value={{
            setSafeTx: mockSetSafeTx,
            setSafeTxError: mockSetSafeTxError,
            setNonce: mockSetNonce,
            setSafeMessage: jest.fn(),
            setSafeMessageHash: jest.fn(),
            setNonceNeeded: jest.fn(),
            setSafeTxGas: jest.fn(),
            setTxOrigin: jest.fn(),
            isReadOnly: false,
            setFeeGasToken: jest.fn(),
          }}
        >
          <ReviewTokenTransfer params={params} onSubmit={jest.fn()} txNonce={txNonce} />
        </SafeTxContext.Provider>
      </SafeScopeContext.Provider>,
    )

  it('should use useTrustedTokenBalances for token lookup', async () => {
    withSafeSDK()

    renderComponent()

    expect(useTrustedTokenBalancesSpy).toHaveBeenCalled()

    await waitFor(() => {
      expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalled()
    })
  })

  it('should not build transaction when balances are loading', async () => {
    useTrustedTokenBalancesSpy.mockReturnValue([undefined, undefined, true])
    withSafeSDK()

    renderComponent()

    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
  })

  it('should build transaction when balances are available', async () => {
    withSafeSDK()

    renderComponent()

    await waitFor(() => {
      expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            to: USDC_ADDRESS,
          }),
        ]),
        undefined,
      )
    })
  })

  it('should skip tokens not found in balances', async () => {
    const paramsWithUnknownToken: MultiTokenTransferParams = {
      ...mockParams,
      recipients: [{ ...mockParams.recipients[0], tokenAddress: '0x0000000000000000000000000000000000000001' }],
    }
    withSafeSDK()

    renderComponent(paramsWithUnknownToken)

    await waitFor(() => {
      expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith([], undefined)
    })
  })

  it('should, when it closes before the transfer is built, not hand the late transfer to the flow', async () => {
    let finishBuild: (tx: SafeTransaction) => void = () => {}
    createMultiSendCallOnlyTxSpy.mockReturnValue(new Promise((resolve) => (finishBuild = resolve)))
    withSafeSDK()
    const { unmount } = renderComponent()
    await waitFor(() => expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalled())

    unmount()
    await act(async () => finishBuild(safeTxBuilder().build()))

    expect(mockSetSafeTx).not.toHaveBeenCalled()
  })

  it('should, when the balances refresh while the transfer is built, still hand the transfer to the flow', async () => {
    let finishBuild: (tx: SafeTransaction) => void = () => {}
    createMultiSendCallOnlyTxSpy.mockReturnValueOnce(new Promise((resolve) => (finishBuild = resolve)))
    createMultiSendCallOnlyTxSpy.mockReturnValue(new Promise(() => {}))
    withSafeSDK()
    const { rerender } = renderComponent()
    await waitFor(() => expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledTimes(1))

    useTrustedTokenBalancesSpy.mockReturnValue([{ ...mockBalances, items: [...mockBalances.items] }, undefined, false])
    rerender(
      <SafeScopeContext.Provider value={undefined}>
        <SafeTxContext.Provider
          value={{
            setSafeTx: mockSetSafeTx,
            setSafeTxError: mockSetSafeTxError,
            setNonce: mockSetNonce,
            setSafeMessage: jest.fn(),
            setSafeMessageHash: jest.fn(),
            setNonceNeeded: jest.fn(),
            setSafeTxGas: jest.fn(),
            setTxOrigin: jest.fn(),
            isReadOnly: false,
            setFeeGasToken: jest.fn(),
          }}
        >
          <ReviewTokenTransfer params={mockParams} onSubmit={jest.fn()} />
        </SafeTxContext.Provider>
      </SafeScopeContext.Provider>,
    )
    await waitFor(() => expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledTimes(2))
    const built = safeTxBuilder().build()
    await act(async () => finishBuild(built))

    expect(mockSetSafeTx).toHaveBeenCalledWith(built)
  })

  it('builds the transfer once the Safe SDK is ready when the review opens before it', async () => {
    const transfer = safeTxBuilder().build()

    renderComponent()
    act(() => setSafeSDK(safeSDKCreating(transfer)))

    await waitFor(() => expect(mockSetSafeTx).toHaveBeenCalledWith(transfer))
    expect(mockSetSafeTxError).not.toHaveBeenCalled()
  })

  it('should set nonce when txNonce is provided', async () => {
    renderComponent(mockParams, 5)

    await waitFor(() => {
      expect(mockSetNonce).toHaveBeenCalledWith(5)
    })
  })

  describe('in a Safe scope', () => {
    const scopeTarget = () => ({ chainId: faker.string.numeric(5), safeAddress: faker.finance.ethereumAddress() })

    it('builds the transfer with the SDK of the Safe scope it is opened in', async () => {
      const context = safeScopeContextFor(scopeTarget())
      const scope = { ...context, scope: context.scope && { ...context.scope, sdk: {} as Safe } }

      renderComponent(mockParams, undefined, scope)

      await waitFor(() => {
        expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(
          expect.arrayContaining([expect.objectContaining({ to: USDC_ADDRESS })]),
          scope.scope,
        )
      })
    })

    it('waits for the scoped Safe SDK before building the transfer', async () => {
      renderComponent(mockParams, undefined, safeScopeContextFor(scopeTarget()))

      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
    })

    it('builds the transfer with the Safe in the URL outside a scope', async () => {
      withSafeSDK()

      renderComponent()

      await waitFor(() => {
        expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(expect.any(Array), undefined)
      })
    })
  })

  describe('recipient rows', () => {
    const recipients = [
      { recipient: '0x1111111111111111111111111111111111111111', tokenAddress: USDC_ADDRESS, amount: '10' },
      { recipient: '0x2222222222222222222222222222222222222222', tokenAddress: USDC_ADDRESS, amount: '20' },
      { recipient: '0x3333333333333333333333333333333333333333', tokenAddress: ZERO_ADDRESS, amount: '0.5' },
    ]

    it('shows one numbered row with the amount and address for each recipient', async () => {
      withSafeSDK()

      const { getByText, getAllByText } = renderComponent({ ...mockParams, recipients })

      expect(getByText('Recipient 1')).toBeInTheDocument()
      expect(getByText('Recipient 2')).toBeInTheDocument()
      expect(getByText('Recipient 3')).toBeInTheDocument()
      expect(getByText('0x1111111111111111111111111111111111111111')).toBeInTheDocument()
      expect(getByText('0x3333333333333333333333333333333333333333')).toBeInTheDocument()
      expect(getByText('0x2222222222222222222222222222222222222222')).toBeInTheDocument()
      expect(getByText('10')).toBeInTheDocument()
      expect(getByText('20')).toBeInTheDocument()
      expect(getByText('0.5')).toBeInTheDocument()
      expect(getAllByText('USDC')).toHaveLength(2)
      expect(getAllByText('ETH')).toHaveLength(1)

      await waitFor(() => expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalled())
    })

    it('builds one transfer per recipient', async () => {
      withSafeSDK()

      renderComponent({ ...mockParams, recipients })

      await waitFor(() => {
        expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(
          [
            expect.objectContaining({ to: USDC_ADDRESS, value: '0' }),
            expect.objectContaining({ to: USDC_ADDRESS, value: '0' }),
            expect.objectContaining({ to: '0x3333333333333333333333333333333333333333', value: '500000000000000000' }),
          ],
          undefined,
        )
      })
    })

    it('shows no recipient rows for a single recipient', async () => {
      withSafeSDK()

      const { queryByText } = renderComponent()

      expect(queryByText('Recipient 1')).not.toBeInTheDocument()

      await waitFor(() => expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalled())
    })
  })
})
