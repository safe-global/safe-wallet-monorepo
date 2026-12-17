import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { setBaseUrl } from '@safe-global/store/gateway/cgwClient'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { getNestedTxSlot } from '../components/getNestedTxSlot'
import {
  approveHashHexData,
  approveHashTxInfo,
  customTxInfo,
  detailsWithHexData,
  txAtNonce,
} from '../utils/test-helpers'

const SCOPE_CHAIN_ID = '137'
const CHILD_METHOD = 'addOwnerWithThreshold'

describe('getNestedTxSlot in the drawer SafeScope', () => {
  const urlSafe = fakerChecksummedAddress()
  const scopeSafe = fakerChecksummedAddress()
  const signedHash = `0x${'ab'.repeat(32)}`

  beforeEach(() => {
    setBaseUrl(GATEWAY_URL)
    window.history.pushState({}, '', `/transactions/queue?safe=eth:${urlSafe}`)
  })

  it('looks the approved hash up on the scope chain, not the URL chain', async () => {
    const child = transactionDetailsBuilder()
      .with({
        txInfo: customTxInfo({ methodName: CHILD_METHOD }),
        txData: transactionDataBuilder()
          .with({ dataDecoded: { method: CHILD_METHOD, parameters: [] }, hexData: '0x' })
          .build(),
      })
      .build()
    const lookups: string[] = []
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress`, () => HttpResponse.json({}, { status: 404 })),
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, ({ params }) => {
        lookups.push(`${params.chainId}:${params.id}`)
        return params.chainId === SCOPE_CHAIN_ID ? HttpResponse.json(child) : HttpResponse.json({}, { status: 404 })
      }),
    )
    const slot = getNestedTxSlot(
      txAtNonce(1, { txInfo: approveHashTxInfo() }),
      detailsWithHexData(approveHashHexData(signedHash)),
      false,
    )

    render(
      <SafeScopeProvider
        initial={{ chainId: SCOPE_CHAIN_ID, safeAddress: scopeSafe }}
        pollSafeInfo={false}
        armsSdkGuard={false}
      >
        {slot}
      </SafeScopeProvider>,
    )

    expect(await screen.findByText(CHILD_METHOD)).toBeInTheDocument()
    expect(lookups).toEqual([`${SCOPE_CHAIN_ID}:${signedHash}`])
  })
})
