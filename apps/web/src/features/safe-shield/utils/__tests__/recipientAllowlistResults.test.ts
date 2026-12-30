import { faker } from '@faker-js/faker'
import {
  RecipientAnalysisBuilder,
  RecipientAnalysisResultBuilder,
} from '@safe-global/utils/features/safe-shield/builders'
import {
  RecipientStatus,
  Severity,
  StatusGroup,
  type RecipientAnalysisResults,
} from '@safe-global/utils/features/safe-shield/types'
import { getAddressPoisoningResult, mapVisibleAnalysisResults } from '@safe-global/utils/features/safe-shield/utils'
import { ErrorType, getErrorInfo } from '@safe-global/utils/features/safe-shield/utils/errors'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import type { GuardVerdict } from '../../hooks/useGuardPolicyChecks'
import type { GuardedCall, GuardedTransfer, TransferMethod } from '../toGuardedTransaction'
import * as allowlistResults from '../recipientAllowlistResults'

const ALLOWED: GuardVerdict = { status: 'allowed' }
const NOT_LISTED = { status: 'no-policy' } as const

const transferTo = (recipient: string, method: TransferMethod = 'transfer'): GuardedTransfer => ({
  recipient,
  method,
  call: { to: fakerChecksummedAddress(), value: '0', data: '0x', operation: 0 },
})

const addAllowlistResults = (
  analysis: RecipientAnalysisResults | undefined,
  transfers: GuardedTransfer[],
  verdict: GuardVerdict,
  symbols = new Map<GuardedTransfer, string>(),
) =>
  allowlistResults.addAllowlistResults(
    analysis,
    transfers,
    verdict,
    ({ call }) => [...symbols].find(([transfer]) => transfer.call === call)?.[1],
  )

const refusing = (...transfers: GuardedTransfer[]): GuardVerdict => ({
  status: 'blocked',
  refusal: NOT_LISTED,
  refusedTransfers: transfers.map((transfer) => ({ ...transfer, refusal: NOT_LISTED })),
  uncheckedTransfers: [],
  refusedOtherCalls: [],
})

const refusingUnchecked = (refused: GuardedTransfer[], unchecked: GuardedTransfer[]): GuardVerdict => ({
  status: 'blocked',
  refusal: NOT_LISTED,
  refusedTransfers: refused.map((transfer) => ({ ...transfer, refusal: NOT_LISTED })),
  uncheckedTransfers: unchecked,
  refusedOtherCalls: [],
})

const refusingAsUnsupported = (reason: string): GuardVerdict => ({
  status: 'blocked',
  refusal: { status: 'unsupported', reason },
  refusedTransfers: [],
  uncheckedTransfers: [],
  refusedOtherCalls: [],
})

const REFUSED_ACTION =
  'This batch includes an action that is not a transfer to an allowed recipient. The recipient allowlist does not allow it, so the whole transaction will fail.'

const contractCall = (): GuardedCall => ({
  call: { to: fakerChecksummedAddress(), value: '0', data: '0x12345678', operation: 0 },
})

const alsoRefusingAnAction = (verdict: GuardVerdict): GuardVerdict => ({
  ...verdict,
  ...(verdict.status === 'blocked' && { refusedOtherCalls: [contractCall()] }),
})

const unfamiliar = (address: string): RecipientAnalysisResults => {
  const [results = {}] = new RecipientAnalysisBuilder()
    .addAddress(address)
    .addressBookState([RecipientAnalysisResultBuilder.unknownRecipient().build()])
    .interactionState([RecipientAnalysisResultBuilder.newRecipient().build()])
    .activityState([RecipientAnalysisResultBuilder.lowActivity().build()])
    .done()
    .build()
  return results
}

describe('addAllowlistResults', () => {
  it('shows only that an allowed recipient is on the allowlist, not that the recipient is unfamiliar', () => {
    const recipient = fakerChecksummedAddress()

    const results = addAllowlistResults(unfamiliar(recipient), [transferTo(recipient)], ALLOWED)

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({ severity: Severity.OK, title: 'On the recipient allowlist' }),
    ])
  })

  it('leads with address poisoning when the look-alike recipient is also not on the allowlist', () => {
    const recipient = fakerChecksummedAddress()
    const poisoning = getAddressPoisoningResult({ address: recipient, anchor: fakerChecksummedAddress() })
    const analysis = { [recipient]: { [StatusGroup.ADDRESS_POISONING]: [poisoning] } }
    const transfer = transferTo(recipient)

    const results = addAllowlistResults(analysis, [transfer], refusing(transfer))

    expect(mapVisibleAnalysisResults(results).map(({ type }) => type)).toEqual([
      RecipientStatus.RESEMBLES_TRUSTED_ADDRESS,
      RecipientStatus.NOT_ON_ALLOWLIST,
    ])
  })

  it('keeps address poisoning above the pass of an allowed recipient', () => {
    const recipient = fakerChecksummedAddress()
    const poisoning = getAddressPoisoningResult({ address: recipient, anchor: fakerChecksummedAddress() })
    const analysis = { [recipient]: { [StatusGroup.ADDRESS_POISONING]: [poisoning] } }

    const results = addAllowlistResults(analysis, [transferTo(recipient)], ALLOWED)

    expect(mapVisibleAnalysisResults(results)[0].type).toBe(RecipientStatus.RESEMBLES_TRUSTED_ADDRESS)
  })

  it('adds its result to the analysis of the same recipient in another letter case', () => {
    const recipient = fakerChecksummedAddress()

    const results = addAllowlistResults(unfamiliar(recipient.toLowerCase()), [transferTo(recipient)], ALLOWED)

    expect(Object.keys(results)).toEqual([recipient.toLowerCase()])
  })

  it('reports a recipient that is not on the allowlist as critical', () => {
    const transfer = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [transfer], refusing(transfer))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        severity: Severity.CRITICAL,
        title: 'Not on the recipient allowlist',
        description:
          'The recipient allowlist of this Safe account does not allow this token to this address. The transaction will fail.',
      }),
    ])
  })

  it('names the token that an allowed recipient can receive', () => {
    const transfer = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [transfer], ALLOWED, new Map([[transfer, 'USDC']]))

    expect(mapVisibleAnalysisResults(results)[0].description).toBe('This Safe account can send USDC to this address.')
  })

  it('names the token that the allowlist refuses', () => {
    const transfer = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [transfer], refusing(transfer), new Map([[transfer, 'USDC']]))

    expect(mapVisibleAnalysisResults(results)[0].description).toBe(
      'The recipient allowlist of this Safe account does not allow USDC to this address. The transaction will fail.',
    )
  })

  it('names only the refused tokens of a recipient that gets several', () => {
    const recipient = fakerChecksummedAddress()
    const [usdc, dai, eth] = [transferTo(recipient), transferTo(recipient), transferTo(recipient, 'native')]
    const symbols = new Map([
      [usdc, 'USDC'],
      [dai, 'DAI'],
      [eth, 'ETH'],
    ])

    const results = addAllowlistResults(undefined, [usdc, dai, eth], refusing(usdc, eth), symbols)

    expect(mapVisibleAnalysisResults(results)[0].description).toBe(
      'The recipient allowlist of this Safe account does not allow USDC and ETH to this address. The transaction will fail.',
    )
  })

  it('names no token when one of several is unknown', () => {
    const recipient = fakerChecksummedAddress()
    const [usdc, unknown] = [transferTo(recipient), transferTo(recipient)]

    const results = addAllowlistResults(undefined, [usdc, unknown], ALLOWED, new Map([[usdc, 'USDC']]))

    expect(mapVisibleAnalysisResults(results)[0].description).toBe(
      'This Safe account can send these tokens to this address.',
    )
  })

  it('names the token of the blocked recipients of a batch', () => {
    const allowed = transferTo(fakerChecksummedAddress())
    const blocked = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [allowed, blocked], refusing(blocked), new Map([[blocked, 'USDC']]))

    expect(mapVisibleAnalysisResults(results)[0].description).toBe(
      '1 of 2 recipients is not on the recipient allowlist for USDC. The whole transaction will fail.',
    )
  })

  it('lists only the blocked recipients of a batch and says that the whole transaction fails', () => {
    const allowed = transferTo(fakerChecksummedAddress())
    const blocked = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [allowed, blocked], refusing(blocked))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        severity: Severity.CRITICAL,
        title: 'Not on the recipient allowlist',
        description:
          '1 of 2 recipients is not on the recipient allowlist for the token they would receive. The whole transaction will fail.',
        addresses: [expect.objectContaining({ address: blocked.recipient })],
      }),
    ])
  })

  it('lists the blocked recipients of a batch for each reason they are blocked', () => {
    const notListed = transferTo(fakerChecksummedAddress())
    const pulled = transferTo(fakerChecksummedAddress(), 'transferFrom')
    const allowed = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [notListed, pulled, allowed], refusing(notListed, pulled))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        title: 'Not on the recipient allowlist',
        addresses: [expect.objectContaining({ address: notListed.recipient })],
      }),
      expect.objectContaining({
        title: 'Blocked by the recipient allowlist',
        addresses: [expect.objectContaining({ address: pulled.recipient })],
      }),
    ])
  })

  it('blocks a recipient that gets one allowed and one refused token', () => {
    const recipient = fakerChecksummedAddress()
    const refused = transferTo(recipient)

    const results = addAllowlistResults(undefined, [refused, transferTo(recipient)], refusing(refused))

    expect(mapVisibleAnalysisResults(results).map(({ type }) => type)).toEqual([RecipientStatus.NOT_ON_ALLOWLIST])
  })

  it.each([
    [
      'a gas refund',
      'NonZeroGasPrice',
      'This transaction includes a gas refund, which the recipient allowlist does not allow. The transaction will fail.',
    ],
    [
      'a Safe gas limit',
      'NonZeroSafeTxGas',
      'This transaction sets a Safe gas limit other than 0, which the recipient allowlist does not allow. The transaction will fail.',
    ],
    [
      'a reason the app does not know',
      'SomethingElse',
      'The recipient allowlist does not allow this transaction. The transaction will fail.',
    ],
  ])('says why the allowlist blocks a transfer to an allowed recipient: %s', (_label, reason, description) => {
    const recipient = fakerChecksummedAddress()

    const results = addAllowlistResults(unfamiliar(recipient), [transferTo(recipient)], refusingAsUnsupported(reason))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        severity: Severity.CRITICAL,
        title: 'Blocked by the recipient allowlist',
        description,
      }),
    ])
  })

  it('blames another action and no recipient when every transfer of a batch is allowed', () => {
    const transfers = [transferTo(fakerChecksummedAddress()), transferTo(fakerChecksummedAddress())]

    const results = addAllowlistResults(undefined, transfers, alsoRefusingAnAction(refusing()))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      {
        severity: Severity.CRITICAL,
        type: RecipientStatus.TRANSACTION_BLOCKED_BY_ALLOWLIST,
        title: 'Blocked by the recipient allowlist',
        description: REFUSED_ACTION,
        addresses: undefined,
      },
    ])
  })

  it('blames the refused action and not a transfer that could not be checked', () => {
    const [allowed, unchecked] = [transferTo(fakerChecksummedAddress()), transferTo(fakerChecksummedAddress())]

    const results = addAllowlistResults(
      undefined,
      [allowed, unchecked],
      alsoRefusingAnAction(refusingUnchecked([], [unchecked])),
    )

    expect(mapVisibleAnalysisResults(results).map(({ description }) => description)).toEqual([REFUSED_ACTION])
  })

  it.each([
    ['the gas refund', 'NonZeroGasPrice', expect.stringContaining('gas refund')],
    ['the refused action when the reason is unknown', faker.lorem.word(), REFUSED_ACTION],
  ])('blames %s of a batch that includes a refused action', (_, reason, description) => {
    const verdict = alsoRefusingAnAction({
      status: 'blocked',
      refusal: { status: 'unsupported', reason },
      refusedTransfers: [],
      uncheckedTransfers: [],
      refusedOtherCalls: [],
    })

    const results = addAllowlistResults(undefined, [transferTo(fakerChecksummedAddress())], verdict)

    expect(mapVisibleAnalysisResults(results).map((result) => result.description)).toEqual([description])
  })

  it('reports both the blocked recipient and the refused action of a batch', () => {
    const allowed = transferTo(fakerChecksummedAddress())
    const blocked = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [allowed, blocked], alsoRefusingAnAction(refusing(blocked)))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        title: 'Not on the recipient allowlist',
        addresses: [expect.objectContaining({ address: blocked.recipient })],
      }),
      expect.objectContaining({ description: REFUSED_ACTION, addresses: undefined }),
    ])
  })

  it('reports both problems when the blocked recipient is the only recipient of the batch', () => {
    const blocked = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [blocked], alsoRefusingAnAction(refusing(blocked)))

    expect(mapVisibleAnalysisResults(results).map(({ type }) => type)).toEqual([
      RecipientStatus.NOT_ON_ALLOWLIST,
      RecipientStatus.TRANSACTION_BLOCKED_BY_ALLOWLIST,
    ])
  })

  it('lists no recipient of a batch that is blocked because of its gas refund', () => {
    const transfers = [transferTo(fakerChecksummedAddress()), transferTo(fakerChecksummedAddress())]

    const results = addAllowlistResults(undefined, transfers, refusingAsUnsupported('NonZeroGasPrice'))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({ title: 'Blocked by the recipient allowlist', addresses: undefined }),
    ])
  })

  it.each<TransferMethod>(['transferFrom', 'safeTransferFrom'])('names %s as the reason it is blocked', (method) => {
    const transfer = transferTo(fakerChecksummedAddress(), method)

    const results = addAllowlistResults(undefined, [transfer], refusing(transfer))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        severity: Severity.CRITICAL,
        title: 'Blocked by the recipient allowlist',
        description: `The recipient allowlist does not allow ${method}. The transaction will fail.`,
      }),
    ])
  })

  it('keeps the results of the other recipients when one transfer could not be checked', () => {
    const allowed = transferTo(fakerChecksummedAddress())
    const blocked = transferTo(fakerChecksummedAddress())
    const unchecked = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(
      undefined,
      [allowed, blocked, unchecked],
      refusingUnchecked([blocked], [unchecked]),
    )

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        severity: Severity.CRITICAL,
        title: 'Not on the recipient allowlist',
        addresses: [expect.objectContaining({ address: blocked.recipient })],
      }),
      expect.objectContaining({
        severity: Severity.WARN,
        title: 'Recipient allowlist check failed',
        addresses: [expect.objectContaining({ address: unchecked.recipient })],
      }),
    ])
  })

  it('blocks only the unchecked recipient when no other transfer is refused', () => {
    const allowed = transferTo(fakerChecksummedAddress())
    const unchecked = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(undefined, [allowed, unchecked], refusingUnchecked([], [unchecked]))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        severity: Severity.CRITICAL,
        title: 'Blocked by the recipient allowlist',
        addresses: [expect.objectContaining({ address: unchecked.recipient })],
      }),
    ])
  })

  it('lists transferFrom and safeTransferFrom refusals separately, each with its reason', () => {
    const pulled = transferTo(fakerChecksummedAddress(), 'transferFrom')
    const safelyPulled = transferTo(fakerChecksummedAddress(), 'safeTransferFrom')

    const results = addAllowlistResults(undefined, [pulled, safelyPulled], refusing(pulled, safelyPulled))

    expect(mapVisibleAnalysisResults(results)).toEqual([
      expect.objectContaining({
        description: 'The recipient allowlist does not allow transferFrom. The transaction will fail.',
        addresses: [expect.objectContaining({ address: pulled.recipient })],
      }),
      expect.objectContaining({
        description: 'The recipient allowlist does not allow safeTransferFrom. The transaction will fail.',
        addresses: [expect.objectContaining({ address: safelyPulled.recipient })],
      }),
    ])
  })

  it('claims nothing about a single recipient when the transfers could not be checked one by one', () => {
    const recipient = fakerChecksummedAddress()
    const transfer = transferTo(recipient)

    const results = addAllowlistResults(unfamiliar(recipient), [transfer], refusingUnchecked([], [transfer]))

    const types = mapVisibleAnalysisResults(results).map(({ type }) => type)
    expect(types[0]).toBe(RecipientStatus.BLOCKED_BY_ALLOWLIST)
    expect(types).toContain(RecipientStatus.UNKNOWN_RECIPIENT)
  })

  it('warns when the allowlist could not be checked and keeps the other findings', () => {
    const recipient = fakerChecksummedAddress()

    const results = addAllowlistResults(unfamiliar(recipient), [transferTo(recipient)], { status: 'failed' })

    const [first, ...others] = mapVisibleAnalysisResults(results)
    expect(first).toMatchObject({ severity: Severity.WARN, title: 'Recipient allowlist check failed' })
    expect(others).toHaveLength(3)
  })

  it('does not count the Safe that a failed recipient analysis is filed under as a recipient', () => {
    const safeAddress = fakerChecksummedAddress()
    const analysis = { [safeAddress]: { [StatusGroup.COMMON]: [getErrorInfo(ErrorType.RECIPIENT)] } }
    const transfer = transferTo(fakerChecksummedAddress())

    const results = addAllowlistResults(analysis, [transfer], refusing(transfer))

    expect(Object.keys(results)).toEqual([transfer.recipient])
    expect(mapVisibleAnalysisResults(results).map(({ title }) => title)).toEqual([
      'Not on the recipient allowlist',
      'Recipient analysis failed',
    ])
  })
})
