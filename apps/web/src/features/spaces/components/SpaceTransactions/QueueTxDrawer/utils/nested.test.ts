import { TypeSectionKind } from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import {
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { getNestedSecurityIssues, getNestedTx, getNestedTxHref } from './nested'
import {
  addressInfo,
  approveHashTxInfo,
  cancellationTxInfo,
  customTxInfo,
  migrateTxDetails,
  migrateTxInfo,
  NATIVE,
  ONE_ETH,
  settingsChangeTxInfo,
  swapOrderTxInfo,
  transferTxInfo,
} from './test-helpers'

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
    expect(labels).toEqual(['Action', 'To', 'Amount'])
  })

  describe('when the original is itself nested', () => {
    const approval = transactionDetailsBuilder().with({ txInfo: approveHashTxInfo(), txData: null }).build()
    const innerRow = (inner: Parameters<typeof getNestedTx>[1]['inner']) => {
      const nested = getNestedTx({ state: 'ready', details: approval }, { ...context, inner })
      return nested.state === 'ready' ? nested.rows.find((row) => row.id === 'inner') : undefined
    }

    it('names what it approves', () => {
      const details = transactionDetailsBuilder()
        .with({ txInfo: transferTxInfo({ type: 'NATIVE_COIN', value: ONE_ETH }), txData: null })
        .build()

      expect(innerRow({ kind: 'approval', child: { state: 'ready', details } })).toEqual({
        id: 'inner',
        label: 'Approves',
        value: { kind: 'text', text: 'Send 1 ETH' },
      })
    })

    it('says Executes for an execution', () => {
      expect(innerRow({ kind: 'execution', child: { state: 'loading' } })).toEqual({
        id: 'inner',
        label: 'Executes',
        value: { kind: 'loading' },
      })
    })

    it("says it's unavailable when that transaction can't be loaded", () => {
      expect(innerRow({ kind: 'approval', child: { state: 'error' } })?.value).toEqual({ kind: 'unavailable' })
    })

    it('adds no row to an original that is not nested', () => {
      expect(innerRow(undefined)).toBeUndefined()
    })
  })

  it('leads a contract call with its action and the contract it calls', () => {
    const to = addressInfo('Example NFT')
    const details = childDetails({ txInfo: customTxInfo({ to, methodName: 'setApprovalForAll' }) })

    expect(sectionLabels(details)).toEqual(expect.arrayContaining(['Action', 'To', 'Method']))
    expect(sectionLabels(details).slice(0, 2)).toEqual(['Action', 'To'])
  })

  it("shows the raw data of a call the gateway couldn't decode", () => {
    const details = childDetails({
      txInfo: customTxInfo({ methodName: null }),
      txData: transactionDataBuilder().with({ dataDecoded: null, hexData: '0xdeadbeef', operation: 0 }).build(),
    })

    expect(JSON.stringify(readySection(details))).toContain('0xdeadbeef')
    expect(sectionLabels(details)).toContain('Data')
  })

  it('leads a swap with what it sells and buys', () => {
    expect(sectionLabels(childDetails({ txInfo: swapOrderTxInfo() })).slice(0, 3)).toEqual(['Action', 'Sell', 'Buy'])
  })

  it('names the action and the guard a nested delete guard removes', () => {
    const nested = getNestedTx(
      {
        state: 'ready',
        details: childDetails({ txInfo: settingsChangeTxInfo({ type: 'DELETE_GUARD', guard: addressInfo() }) }),
      },
      context,
    )

    expect(nested.state === 'ready' && nested.rows.map((row) => row.label)).toEqual(['Action', 'Guard'])
  })

  it('shows what a migration does and the call it makes', () => {
    const details = childDetails({
      txInfo: { ...migrateTxInfo(), methodName: 'migrateToL2' },
      txData: migrateTxDetails().txData,
    })

    expect(sectionLabels(details)).toEqual(expect.arrayContaining(['Action', 'To', 'Effect', 'Method']))
  })

  it("names the rejection's own nonce", () => {
    const details = childDetails({
      txInfo: cancellationTxInfo(),
      detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ nonce: 42 }).build(),
    })

    expect(JSON.stringify(getNestedTx({ state: 'ready', details }, context))).toContain('nonce #42')
  })
})

describe('getNestedSecurityIssues', () => {
  it("flags the original transaction's confirmation policy change, named as its own", () => {
    const details = childDetails({
      txInfo: settingsChangeTxInfo({ type: 'ADD_OWNER', owner: addressInfo(), threshold: 2 }),
    })

    expect(getNestedSecurityIssues({ details, chainId: '1', chains: [] })).toEqual([
      expect.objectContaining({ id: 'nested-policy', title: 'Confirmation policy change in the original transaction' }),
    ])
  })

  it('flags an original transaction that sets an untrusted fallback handler', () => {
    const details = childDetails({ txInfo: customTxInfo() })

    expect(
      getNestedSecurityIssues({ details, chainId: '1', chains: [], untrustedFallbackHandler: true }),
    ).toContainEqual(
      expect.objectContaining({
        id: expect.stringMatching(/^nested-/),
        title: expect.stringMatching(/in the original transaction$/),
      }),
    )
  })

  it('leaves out "untrusted", which the Safe level does not flag for an original transaction', () => {
    const details = childDetails({
      txInfo: customTxInfo(),
      detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ trusted: false }).build(),
    })

    expect(getNestedSecurityIssues({ details, chainId: '1', chains: [] })).toEqual([])
  })
})

const childDetails = (overrides: Partial<TransactionDetails>): TransactionDetails =>
  transactionDetailsBuilder()
    .with({ txData: transactionDataBuilder().with({ operation: 0 }).build(), ...overrides })
    .build()

const readySection = (details: TransactionDetails) => {
  const nested = getNestedTx({ state: 'ready', details }, context)
  return nested.state === 'ready' ? nested.section : undefined
}

const sectionLabels = (details: TransactionDetails): string[] => {
  const section = readySection(details)
  return section && 'rows' in section ? section.rows.map((row) => row.label) : []
}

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
