import type { ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { render, screen, waitFor, within } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { createRemoveGuardTxs } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { TWAP_FALLBACK_HANDLER } from '@/features/swap/public/utils'
import * as useChainsModule from '@/hooks/useChains'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import ReviewRemoveGuard from '../ReviewRemoveGuard'

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/services/tx/tx-sender/create', () => ({ createMultiSendCallOnlyTx: jest.fn() }))
jest.mock('../../RecipientAllowlistFlow/ReviewStep/AllowlistTransactionCalls', () => ({
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))

const CHAIN_ID = '11155111'
const COMPATIBILITY_HANDLER_1_5_0 = '0x3EfCBb83A4A7AfcB4F68D501E2c2203a38be77f4'
const SETUP_FALLBACK_HANDLER = '0x54e86d004d71a8D2112ec75FaCE57D730b0433F3'
const SAFE = faker.finance.ethereumAddress()

const renderReview = () =>
  render(
    <SafeTxContext.Provider
      value={{ setSafeTx: jest.fn(), setSafeTxError: jest.fn() } as unknown as SafeTxContextParams}
    >
      <ReviewRemoveGuard onSubmit={jest.fn()} />
    </SafeTxContext.Provider>,
  )

const mockScope = (version: string | undefined, fallbackHandler?: string) =>
  jest.mocked(useSafeScope).mockReturnValue({
    chainId: CHAIN_ID,
    safeAddress: SAFE,
    sdk: {},
    safe: { version, fallbackHandler: fallbackHandler ? { value: fallbackHandler } : null },
  } as unknown as ReturnType<typeof useSafeScope>)

describe('ReviewRemoveGuard', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    jest
      .mocked(createMultiSendCallOnlyTx)
      .mockResolvedValue({} as Awaited<ReturnType<typeof createMultiSendCallOnlyTx>>)
  })

  it('should, when a Safe of 1.5.0 removes the guard, batch only emptying both guard slots and setting the CompatibilityFallbackHandler of 1.5.0', async () => {
    mockScope('1.5.0+L2')

    renderReview()

    await waitFor(() =>
      expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith(
        createRemoveGuardTxs(SAFE, COMPATIBILITY_HANDLER_1_5_0),
        expect.anything(),
      ),
    )
  })

  it('should, when the version of the Safe is not known yet, build no batch', () => {
    mockScope(undefined)

    renderReview()

    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  it.each([
    ['a custom fallback handler', faker.finance.ethereumAddress()],
    ["CoW's TWAP fallback handler", TWAP_FALLBACK_HANDLER],
  ])('should warn and show the shortened handler, when the Safe uses %s', async (_, handler) => {
    mockScope('1.5.0', handler)

    renderReview()

    expect(await screen.findByTestId('replaced-fallback-handler-warning')).toHaveTextContent(shortenAddress(handler))
  })

  it('should link the handler to the block explorer of the chain, when the Safe uses a custom fallback handler', async () => {
    const handler = faker.finance.ethereumAddress()
    const sepolia = chainBuilder()
      .with({
        chainId: CHAIN_ID,
        blockExplorerUriTemplate: {
          address: 'https://sepolia.etherscan.io/address/{{address}}',
          txHash: 'https://sepolia.etherscan.io/tx/{{txHash}}',
          api: 'https://api-sepolia.etherscan.io/api',
        },
      })
      .build()
    jest.spyOn(useChainsModule, 'useChain').mockReturnValue(sepolia)
    mockScope('1.5.0', handler)

    renderReview()

    const warning = await screen.findByTestId('replaced-fallback-handler-warning')
    expect(within(warning).getByTestId('explorer-btn')).toHaveAttribute(
      'href',
      `https://sepolia.etherscan.io/address/${handler}`,
    )
  })

  it('should still set the CompatibilityFallbackHandler, when the Safe uses a custom fallback handler', async () => {
    mockScope('1.5.0', faker.finance.ethereumAddress())

    renderReview()

    await waitFor(() =>
      expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith(
        createRemoveGuardTxs(SAFE, COMPATIBILITY_HANDLER_1_5_0),
        expect.anything(),
      ),
    )
  })

  it.each([
    ['the TokenCallbackHandler of the setup', SETUP_FALLBACK_HANDLER],
    ['the CompatibilityFallbackHandler', COMPATIBILITY_HANDLER_1_5_0],
    ['no fallback handler', undefined],
  ])('should not warn, when the Safe uses %s', async (_, handler) => {
    mockScope('1.5.0', handler)

    renderReview()

    await waitFor(() => expect(createMultiSendCallOnlyTx).toHaveBeenCalled())
    expect(screen.queryByTestId('replaced-fallback-handler-warning')).not.toBeInTheDocument()
  })
})
