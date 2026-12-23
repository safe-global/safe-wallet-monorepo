import {
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { WARNING_LABELS } from '../../utils'
import { getSecurityIssues, isSecurityOpen } from './issues'
import {
  addressInfo,
  customTxInfo,
  lifiSwapTxInfo,
  migrateTxInfo,
  randomAddress,
  settingsChangeTxInfo,
  swapOrderTxInfo,
} from './test-helpers'

describe('getSecurityIssues', () => {
  const batchDetails = (calls: Array<{ operation: 0 | 1; to: string }>) => {
    const txData = transactionDataBuilder()
      .with({
        operation: 1,
        trustedDelegateCallTarget: true,
        dataDecoded: {
          method: 'multiSend',
          parameters: [
            {
              name: 'transactions',
              type: 'bytes',
              value: '0x',
              valueDecoded: calls.map((call) => ({ ...call, value: '0', data: '0x12345678' })),
            },
          ],
        },
      })
      .build()
    return transactionDetailsBuilder()
      .with({ txData, detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ trusted: true }).build() })
      .build()
  }

  it('warns about delegate calls inside a batch, naming the actions', () => {
    const delegate = { operation: 1 as const, to: randomAddress() }
    const details = batchDetails([delegate, { ...delegate, operation: 0 }, delegate])

    expect(issues({ details })).toContainEqual(
      expect.objectContaining({
        id: 'batch-delegate',
        title: 'Unexpected delegate call',
        description: 'Actions 1, 3 call a smart contract that will be able to modify your Safe account.',
      }),
    )
  })

  it('trusts a delegate call to the L2 migration contract inside a batch', () => {
    const details = batchDetails([
      { operation: 1, to: migrateTxInfo().to.value },
      { operation: 1, to: randomAddress() },
    ])

    expect(issues({ details })).toContainEqual(
      expect.objectContaining({
        id: 'batch-delegate',
        description: 'Action 2 calls a smart contract that will be able to modify your Safe account.',
      }),
    )
  })

  const issues = (args: Partial<Parameters<typeof getSecurityIssues>[0]> = {}) =>
    getSecurityIssues({ txInfo: customTxInfo(), chainId: '1', safeAddress: randomAddress(), warnings: [], ...args })

  it('has no issues for a trusted call', () => {
    expect(issues({ details: transactionDetailsBuilder().build() })).toEqual([])
  })

  it('has no issues before the details load', () => {
    expect(issues()).toEqual([])
  })

  it('calls an untrusted transaction critical, as the transaction details do, but not while it is pending', () => {
    const details = transactionDetailsBuilder()
      .with({ detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ trusted: false }).build() })
      .build()

    expect(issues({ details })).toEqual([expect.objectContaining({ id: 'untrusted', severity: 'critical' })])
    expect(issues({ details, isPending: true })).toEqual([])
  })

  it('shows a delegate call to a trusted target as a passed check', () => {
    const details = transactionDetailsBuilder()
      .with({ txData: transactionDataBuilder().with({ operation: 1, trustedDelegateCallTarget: true }).build() })
      .build()

    expect(issues({ details })).toEqual([
      expect.objectContaining({ id: 'delegate', title: 'Delegate call', severity: 'ok' }),
    ])
  })

  it('warns about a delegate call to an untrusted target, with the help article', () => {
    const details = transactionDetailsBuilder()
      .with({ txData: transactionDataBuilder().with({ operation: 1, trustedDelegateCallTarget: null }).build() })
      .build()

    expect(issues({ details })).toEqual([
      expect.objectContaining({
        id: 'delegate',
        title: 'Unexpected delegate call',
        severity: 'warning',
        link: { href: expect.stringContaining('unexpected-delegate-call'), label: 'Learn more' },
      }),
    ])
  })

  it.each([
    { type: 'ADD_OWNER' as const, owner: addressInfo(), threshold: 2 },
    { type: 'REMOVE_OWNER' as const, owner: addressInfo(), threshold: 1 },
    { type: 'CHANGE_THRESHOLD' as const, threshold: 2 },
  ])('warns about a confirmation policy change for $type', (settingsInfo) => {
    expect(issues({ txInfo: settingsChangeTxInfo(settingsInfo) })).toEqual([
      expect.objectContaining({ id: 'policy', title: 'Confirmation policy change' }),
    ])
  })

  it('warns when a swap pays another account, pointing at the recipient', () => {
    const owner = randomAddress()
    const swapEntry = (receiver: string | null) => ({
      txInfo: swapOrderTxInfo({ owner, receiver }),
      safeAddress: owner,
    })

    expect(issues(swapEntry(randomAddress()))).toEqual([
      expect.objectContaining({ id: 'other-recipient', severity: 'warning', row: 'to', tag: 'Not this Safe' }),
    ])
    expect(issues(swapEntry(null))).toEqual([])
  })

  it('reads a zero or explicit owner receiver as the order paying its owner', () => {
    const owner = randomAddress()
    const swapEntry = (receiver: string) => ({ txInfo: swapOrderTxInfo({ owner, receiver }), safeAddress: owner })

    expect(issues(swapEntry(ZERO_ADDRESS))).toEqual([])
    expect(issues(swapEntry(owner))).toEqual([])
  })

  it('warns when a LI.FI swap pays an account other than this Safe', () => {
    const safeAddress = randomAddress()
    const lifiEntry = (recipient: string) => ({
      txInfo: { ...lifiSwapTxInfo(), recipient: { value: recipient } },
      safeAddress,
    })

    expect(issues(lifiEntry(randomAddress()))).toEqual([expect.objectContaining({ id: 'other-recipient' })])
    expect(issues(lifiEntry(safeAddress))).toEqual([])
  })

  it('does not warn about a settings change that keeps the confirmation policy', () => {
    expect(issues({ txInfo: settingsChangeTxInfo({ type: 'DELETE_GUARD', guard: null }) })).toEqual([])
  })

  it.each([
    [WARNING_LABELS.imitation, 'critical', 'to', 'Lookalike'],
    [WARNING_LABELS.untrustedToken, 'warning', 'amount', 'Unverified'],
    [WARNING_LABELS.unknownNetwork, 'warning', 'to', 'Unknown'],
    [WARNING_LABELS.policyChange, 'warning', undefined, undefined],
    [WARNING_LABELS.toSelf, 'info', 'to', 'This Safe'],
  ])('turns the "%s" row warning into a %s issue', (warning, severity, row, tag) => {
    const tagged = row ? { row, tag } : {}

    expect(issues({ warnings: [warning] })).toEqual([expect.objectContaining({ id: warning, severity, ...tagged })])
  })

  it('leaves out an expired order, which is a queue alert', () => {
    expect(issues({ warnings: [WARNING_LABELS.expired] })).toEqual([])
  })

  it('warns about an unofficial fallback handler', () => {
    expect(issues({ untrustedFallbackHandler: true })).toEqual([
      expect.objectContaining({ id: 'untrusted-fallback-handler', severity: 'warning' }),
    ])
  })

  it('flags critical and warning findings as blocking, not info or passed checks', () => {
    const blocking = issues({ warnings: [WARNING_LABELS.toSelf, WARNING_LABELS.untrustedToken] }).map(
      ({ id, blocking }) => [id, blocking],
    )

    expect(blocking).toEqual([
      [WARNING_LABELS.untrustedToken, true],
      [WARNING_LABELS.toSelf, false],
    ])
  })

  it('lists the most severe first', () => {
    const details = transactionDetailsBuilder()
      .with({
        detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ trusted: false }).build(),
        txData: transactionDataBuilder().with({ operation: 1 }).build(),
      })
      .build()

    const ids = issues({ details, warnings: [WARNING_LABELS.toSelf, WARNING_LABELS.imitation] }).map(({ id }) => id)

    expect(ids).toEqual([WARNING_LABELS.imitation, 'untrusted', 'delegate', WARNING_LABELS.toSelf])
  })
})

describe('isSecurityOpen', () => {
  const txInfo = customTxInfo()

  it('opens Security for a critical finding only', () => {
    expect(
      isSecurityOpen(
        getSecurityIssues({ txInfo, chainId: '1', safeAddress: randomAddress(), warnings: [WARNING_LABELS.imitation] }),
      ),
    ).toBe(true)
    expect(
      isSecurityOpen(
        getSecurityIssues({
          txInfo,
          chainId: '1',
          safeAddress: randomAddress(),
          warnings: [WARNING_LABELS.untrustedToken],
        }),
      ),
    ).toBe(false)
  })
})
