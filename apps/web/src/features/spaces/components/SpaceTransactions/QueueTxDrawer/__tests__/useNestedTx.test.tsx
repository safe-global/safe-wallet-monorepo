import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { setBaseUrl } from '@safe-global/store/gateway/cgwClient'
import { TypeSectionKind } from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import useTxPreview from '@/components/tx/confirmation-views/useTxPreview'
import { useNestedTx } from '../hooks/useNestedTx'
import {
  approveHashHexData,
  approveHashTxInfo,
  customTxInfo,
  detailsWithHexData,
  execTransactionHexData,
  execTransactionTxInfo,
  settingsChangeTxInfo,
  txAtNonce,
} from '../utils/test-helpers'

jest.mock('@/components/tx/confirmation-views/useTxPreview', () => ({
  __esModule: true,
  default: jest.fn(() => [undefined, undefined, false]),
}))

const SCOPE_CHAIN_ID = '137'
const CHILD_METHOD = 'addOwnerWithThreshold'

const childTxInfo = () => customTxInfo({ methodName: CHILD_METHOD })
const childTxData = () =>
  transactionDataBuilder()
    .with({ dataDecoded: { method: CHILD_METHOD, parameters: [] }, hexData: '0x', operation: 0 })
    .build()
const childDetails = () => transactionDetailsBuilder().with({ txInfo: childTxInfo(), txData: childTxData() }).build()

const renderSlot = (args: Omit<Parameters<typeof useNestedTx>[0], 'chainId' | 'spaceId'>) =>
  renderHook(() => useNestedTx({ ...args, chainId: SCOPE_CHAIN_ID, spaceId: undefined }), {
    wrapper: ({ children }) => (
      <SafeScopeProvider
        initial={{ chainId: SCOPE_CHAIN_ID, safeAddress: fakerChecksummedAddress() }}
        pollSafeInfo={false}
        armsSdkGuard={false}
      >
        {children}
      </SafeScopeProvider>
    ),
  })

describe('useNestedTx', () => {
  const signedHash = `0x${'ab'.repeat(32)}`
  const approval = () => txAtNonce(1, { txInfo: approveHashTxInfo() })
  let lookups: string[]

  beforeEach(() => {
    setBaseUrl(GATEWAY_URL)
    window.history.pushState({}, '', `/transactions/queue?safe=eth:${fakerChecksummedAddress()}`)
    lookups = []
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress`, () => HttpResponse.json({}, { status: 404 })),
    )
  })

  it("looks the approved hash up on the transaction's chain and shows it with the drawer's own section", async () => {
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, ({ params }) => {
        lookups.push(`${params.chainId}:${params.id}`)
        return params.chainId === SCOPE_CHAIN_ID
          ? HttpResponse.json(childDetails())
          : HttpResponse.json({}, { status: 404 })
      }),
    )

    const { result } = renderSlot({
      tx: approval(),
      details: detailsWithHexData(approveHashHexData(signedHash)),
      detailsFailed: false,
    })

    await waitFor(() => expect(result.current.slot?.nested.state).toBe('ready'))
    const nested = result.current.slot?.nested
    expect(nested?.state === 'ready' && nested.section.kind).toBe(TypeSectionKind.CONTRACT_CALL)
    expect(JSON.stringify(nested)).toContain(CHILD_METHOD)
    expect(lookups).toEqual([`${SCOPE_CHAIN_ID}:${signedHash}`])
    expect(result.current.slot?.openLink).toBeDefined()
  })

  it("flags the original transaction's own risks for the parent's Security section", async () => {
    const child = transactionDetailsBuilder()
      .with({
        txInfo: settingsChangeTxInfo({ type: 'ADD_OWNER', owner: { value: fakerChecksummedAddress() }, threshold: 2 }),
        txData: transactionDataBuilder().with({ operation: 0 }).build(),
      })
      .build()
    server.use(http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () => HttpResponse.json(child)))

    const { result } = renderSlot({
      tx: approval(),
      details: detailsWithHexData(approveHashHexData(signedHash)),
      detailsFailed: false,
    })

    await waitFor(() => expect(result.current.slot?.nested.state).toBe('ready'))
    expect(result.current.issues).toEqual([
      expect.objectContaining({ id: 'nested-policy', title: 'Confirmation policy change in the original transaction' }),
    ])
  })

  it("says so when the approved transaction can't be found", async () => {
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () => HttpResponse.json({}, { status: 404 })),
    )

    const { result } = renderSlot({
      tx: approval(),
      details: detailsWithHexData(approveHashHexData(signedHash)),
      detailsFailed: false,
    })

    await waitFor(() => expect(result.current.slot?.nested.state).toBe('error'))
  })

  it('previews the transaction an execTransaction runs, on the child Safe', () => {
    jest.mocked(useTxPreview).mockReturnValue([{ txInfo: childTxInfo(), txData: childTxData() }, undefined, false])
    const details = detailsWithHexData(execTransactionHexData())

    const { result } = renderSlot({
      tx: txAtNonce(1, { txInfo: execTransactionTxInfo() }),
      details,
      detailsFailed: false,
    })

    expect(jest.mocked(useTxPreview)).toHaveBeenCalledWith(
      expect.objectContaining({ data: '0x', value: '0' }),
      details.txData?.to.value,
    )
    expect(result.current.slot?.nested.state).toBe('ready')
    expect(JSON.stringify(result.current.slot?.nested)).toContain(CHILD_METHOD)
  })

  it('shows a placeholder while the details load', () => {
    const { result } = renderSlot({ tx: approval(), details: undefined, detailsFailed: false })

    expect(result.current).toEqual({ slot: { nested: { state: 'loading' } }, issues: [] })
  })

  it('leaves the section out once the details failed', () => {
    const { result } = renderSlot({ tx: approval(), details: undefined, detailsFailed: true })

    expect(result.current).toEqual({ issues: [] })
  })

  it('leaves the section out for a transaction that is not nested', () => {
    const { result } = renderSlot({
      tx: txAtNonce(1, { txInfo: customTxInfo() }),
      details: detailsWithHexData(approveHashHexData(signedHash)),
      detailsFailed: false,
    })

    expect(result.current).toEqual({ issues: [] })
  })

  it('leaves the section out when the call data is neither an approval nor an execution', () => {
    const { result } = renderSlot({ tx: approval(), details: detailsWithHexData('0xa9059cbb'), detailsFailed: false })

    expect(result.current).toEqual({ issues: [] })
  })
})
