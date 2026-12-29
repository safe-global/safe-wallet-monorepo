import { http, HttpResponse } from 'msw'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { balanceBuilder, erc20TokenBuilder } from '@/tests/builders/balances'
import { chainBuilder } from '@/tests/builders/chains'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import * as chainHooks from '@/hooks/useChains'
import * as counterfactualBalance from '@/features/counterfactual/public/services/getCounterfactualBalance'
import type { GuardedTransfer, TransferMethod } from '../../utils/toGuardedTransaction'
import { useTransferTokenSymbol } from '../useTransferTokenSymbol'

const chain = chainBuilder().build()
const usdc = balanceBuilder()
  .with({ tokenInfo: erc20TokenBuilder().with({ symbol: 'USDC' }).build() })
  .build()

const transferOf = (token: string, method: TransferMethod = 'transfer'): GuardedTransfer => ({
  recipient: fakerChecksummedAddress(),
  method,
  call: { to: token, value: '0', data: '0x', operation: 0 },
})

const serveBalances = () => {
  const onRequest = jest.fn()
  server.use(
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/balances/:fiatCode`, () => {
      onRequest()
      return HttpResponse.json({ fiatTotal: '0', items: [usdc] })
    }),
  )
  return onRequest
}

const renderSymbolLookup = (transfer: GuardedTransfer, deployed = true) =>
  renderHook(() => useTransferTokenSymbol([transfer])(transfer), {
    initialReduxState: {
      safeInfo: {
        data: extendedSafeInfoBuilder().with({ chainId: chain.chainId, deployed }).build(),
        loading: false,
        loaded: true,
      },
    },
  })

describe('useTransferTokenSymbol', () => {
  beforeEach(() => {
    jest.spyOn(chainHooks, 'useCurrentChain').mockReturnValue(chain)
    jest.spyOn(chainHooks, 'useHasFeature').mockReturnValue(false)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('finds the symbol of a token the Safe holds, in any letter case', async () => {
    serveBalances()

    const { result } = renderSymbolLookup(transferOf(usdc.tokenInfo.address.toLowerCase()))

    await waitFor(() => expect(result.current).toBe('USDC'))
  })

  it('gives no symbol for a token that is not among the balances', async () => {
    const onRequest = serveBalances()

    const { result } = renderSymbolLookup(transferOf(fakerChecksummedAddress()))
    await waitFor(() => expect(onRequest).toHaveBeenCalled())

    expect(result.current).toBeUndefined()
  })

  it('names the native currency of the chain without loading the balances', () => {
    const onRequest = serveBalances()

    const { result } = renderSymbolLookup(transferOf(ZERO_ADDRESS, 'native'))

    expect(result.current).toBe(chain.nativeCurrency.symbol)
    expect(onRequest).not.toHaveBeenCalled()
  })

  it('names the native currency for a Safe that is not deployed without reading its balance', () => {
    const readBalance = jest.spyOn(counterfactualBalance, 'getCounterfactualBalance').mockResolvedValue(undefined)

    const { result } = renderSymbolLookup(transferOf(ZERO_ADDRESS, 'native'), false)

    expect(result.current).toBe(chain.nativeCurrency.symbol)
    expect(readBalance).not.toHaveBeenCalled()
  })
})
