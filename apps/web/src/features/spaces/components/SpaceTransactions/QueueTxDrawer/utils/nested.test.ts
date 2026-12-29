import { TypeSectionKind } from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { getNestedTx, getNestedTxHref } from './nested'
import { addressInfo, NATIVE, ONE_ETH, transferTxInfo } from './test-helpers'

const context = { chainId: '1', chains: [], native: NATIVE, resolveName: () => undefined }

describe('getNestedTx', () => {
  it.each(['loading', 'error'] as const)('passes a %s original transaction through', (state) => {
    expect(getNestedTx({ state }, context)).toEqual({ state })
  })

  it('shows a transfer as rows, the way Summary shows one', () => {
    const recipient = addressInfo('Payroll')
    const details = transactionDetailsBuilder()
      .with({
        txInfo: { ...transferTxInfo({ type: 'NATIVE_COIN', value: ONE_ETH }), recipient },
        txData: null,
      })
      .build()

    const nested = getNestedTx({ state: 'ready', details }, context)

    expect(nested.state === 'ready' && nested.section).toEqual({ kind: TypeSectionKind.NONE })
    const labels = nested.state === 'ready' ? nested.rows.map((row) => row.label) : []
    expect(labels).toEqual(expect.arrayContaining(['To', 'Amount']))
  })
})

describe('getNestedTxHref', () => {
  it("links an approval to the approved transaction's page", () => {
    expect(getNestedTxHref({ shortName: 'eth', childSafe: '0xC', approvedHash: '0xH', spaceId: undefined })).toBe(
      '/transactions/tx?safe=eth%3A0xC&id=0xH',
    )
  })

  it("links an execution to the child Safe's history, keeping the Workspace", () => {
    expect(getNestedTxHref({ shortName: 'eth', childSafe: '0xC', spaceId: '7' })).toBe(
      '/transactions/history?safe=eth%3A0xC&spaceId=7',
    )
  })
})
