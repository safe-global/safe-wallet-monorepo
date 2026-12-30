import type * as NotificationsSliceModule from '@/store/notificationsSlice'
import type { Mock } from 'vitest'
import { act } from 'react'
import type { DmkError } from '@ledgerhq/device-management-kit'
import { BaseError } from 'viem'

import { renderHook, waitFor } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { showNotification } from '@/store/notificationsSlice'
import { txDispatch, TxEvent } from '@/services/tx/txEvents'
import { mapLedgerError } from '@/services/onboard/ledger-errors'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import {
  GUARD_ERROR_CODES,
  HYPERNATIVE_APPROVAL_REQUIRED_MESSAGE,
  RATE_LIMIT_USER_MESSAGE,
} from '@/utils/transaction-errors'
import { CGW_ERROR_FALLBACK } from '@safe-global/utils/services/exceptions/gatewayErrors'
import useTxNotifications from '../useTxNotifications'

let mockIsTxFlowOpen = false

vi.mock('@/components/tx-flow/useIsTxFlowOpen', () => ({
  useIsTxFlowOpenRef: () => ({ current: mockIsTxFlowOpen }),
}))

vi.mock('@/store/notificationsSlice', async () => {
  const original = await vi.importActual<typeof NotificationsSliceModule>('@/store/notificationsSlice')
  return {
    ...original,
    showNotification: vi.fn(original.showNotification),
  }
})

const MOCK_CHAIN = chainBuilder().with({ chainId: '1', chainName: 'Ethereum', shortName: 'eth' }).build()
const MOCK_SEPOLIA = chainBuilder().with({ chainId: '11155111', chainName: 'Sepolia', shortName: 'sep' }).build()

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: vi.fn(() => MOCK_CHAIN),
  default: vi.fn(() => ({ configs: [MOCK_CHAIN, MOCK_SEPOLIA] })),
}))

const PAGE_SAFE = '0x1111111111111111111111111111111111111111'
vi.mock('@/hooks/useSafeAddress', () => ({ default: vi.fn(() => PAGE_SAFE) }))

vi.mock('@/hooks/useTxQueue', () => ({
  default: vi.fn(() => ({ page: undefined })),
}))

vi.mock('@/hooks/useIsSafeOwner', () => ({
  default: vi.fn(() => false),
}))

vi.mock('@/hooks/wallets/useWallet', () => ({
  default: vi.fn(() => null),
}))

const mockGetTxDetails = vi.fn(() => Promise.resolve({ data: undefined }))
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/transactions', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/transactions')),
  useLazyTransactionsGetTransactionByIdV1Query: vi.fn(() => [mockGetTxDetails]),
}))

/** The ethers error the Ledger module rejects with, as viem re-wraps it. */
const ledgerSignError = (error: DmkError): Error => {
  const cause = mapLedgerError(error)
  return Object.assign(
    new Error(`An unknown RPC error occurred.\n\nDetails: ${cause.message}\n\nVersion: viem@2.52.2`),
    { cause },
  )
}

const HTML_502 =
  '<html><head><title>502 Bad Gateway</title></head><body><center><h1>502 Bad Gateway</h1></center><hr><center>nginx</center></body></html>'

const lastNotification = () => {
  const calls = (showNotification as unknown as Mock).mock.calls
  return calls[calls.length - 1]?.[0]
}

describe('useTxNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows the generic failure message, with raw details, for an ordinary error', () => {
    renderHook(() => useTxNotifications())

    txDispatch(TxEvent.SIGN_FAILED, { error: new Error('HTTP request failed. Status: 500') })

    expect(lastNotification()).toMatchObject({
      message: 'Failed to sign. Please try again. ',
      detailedMessage: 'HTTP request failed. Status: 500',
      variant: 'error',
    })
  })

  it('translates a Ledger device failure into what the device asked for', () => {
    renderHook(() => useTxNotifications())

    txDispatch(TxEvent.SIGN_FAILED, {
      error: ledgerSignError({
        _tag: 'DeviceLockedError',
        errorCode: '5515',
        message: 'Device is locked.',
      } as DmkError),
    })

    expect(lastNotification()).toMatchObject({
      message: 'Unlock your Ledger and try again.',
      variant: 'error',
    })
  })

  it('withholds the raw payload of a Ledger failure from the Details pane', () => {
    renderHook(() => useTxNotifications())

    // The shape from the bug report: no message, the reason wrapped in an Error.
    txDispatch(TxEvent.SIGN_FAILED, {
      error: ledgerSignError({ _tag: 'InvalidStatusWordError', originalError: new Error('no signature returned') }),
    })

    const notification = lastNotification()

    expect(notification.message).toBe('Your Ledger could not complete the request.')
    // `detailedMessage` is rendered verbatim in a <pre> — this is the surface
    // that leaked "code=UNKNOWN_ERROR ... Version: viem@2.52.2" (WA-3243).
    expect(notification.detailedMessage).toBeUndefined()

    for (const forbidden of ['viem@', 'version=', 'InvalidStatusWordError', 'UNKNOWN_ERROR', 'info={']) {
      expect(JSON.stringify(notification)).not.toContain(forbidden)
    }
  })

  it('stays silent when the user cancels on the device', () => {
    renderHook(() => useTxNotifications())

    txDispatch(TxEvent.SIGN_FAILED, {
      error: ledgerSignError({
        _tag: 'EthAppCommandError',
        errorCode: '6985',
        message: 'Condition not satisfied',
      } as DmkError),
    })

    expect(showNotification).not.toHaveBeenCalled()
  })

  it('shows the Hypernative approval message instead of the generic guard wording', () => {
    renderHook(() => useTxNotifications())

    txDispatch(TxEvent.SIGN_FAILED, {
      error: new Error(`execution reverted (unknown custom error) (data="${GUARD_ERROR_CODES.UNAPPROVED_HASH}")`),
    })

    expect(lastNotification()).toMatchObject({
      message: HYPERNATIVE_APPROVAL_REQUIRED_MESSAGE,
      detailedMessage: undefined,
    })
  })

  it('keeps the generic guard wording for a non-Hypernative guard revert', () => {
    renderHook(() => useTxNotifications())

    txDispatch(TxEvent.SIGN_FAILED, { error: new Error('execution reverted: GS013') })

    const notification = lastNotification()
    expect(notification.message).not.toContain('Hypernative')
  })

  it('keeps the mined-revert message ahead of every other classification', async () => {
    renderHook(() => useTxNotifications())

    txDispatch(TxEvent.REVERTED, {
      txId: '0x1',
      groupKey: '0x1',
      chainId: '1',
      safeAddress: '0x0000000000000000000000000000000000000001',
      error: new Error('reverted'),
    })

    // A notification carrying a txId resolves the human description first.
    await waitFor(() =>
      expect(lastNotification()).toMatchObject({
        message: 'Transaction reverted on Ethereum. Gas was spent.',
      }),
    )
  })
})

describe('useTxNotifications — CGW response states (WA-3252)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const dispatchProposeFailure = async (error: Error) => {
    renderHook(() => useTxNotifications())

    act(() => {
      txDispatch(TxEvent.PROPOSE_FAILED, { error })
    })

    await waitFor(() => expect(showNotification).toHaveBeenCalled())
  }

  it.each([429, 502, 500, 503, 422])('shows the agreed copy for a %s from CGW', async (status) => {
    await dispatchProposeFailure(asError({ status, data: {} }))

    expect(lastNotification().message).toBe('Something went wrong on our end. Try again.')
  })

  it('never leaks the raw HTML body of a 502 into the toast (the original defect)', async () => {
    await dispatchProposeFailure(
      asError({
        status: 'PARSING_ERROR',
        originalStatus: 502,
        data: HTML_502,
        error: "SyntaxError: Unexpected token '<'",
      }),
    )

    const notification = lastNotification()
    expect(notification.message).toBe('Something went wrong on our end. Try again.')
    expect(notification.detailedMessage).toBeUndefined()
    expect(JSON.stringify(notification)).not.toContain('nginx')
    expect(JSON.stringify(notification)).not.toContain('Bad Gateway')
    expect(JSON.stringify(notification)).not.toContain('<html')
  })

  it('surfaces exactly one toast per 422, carrying the agreed copy', async () => {
    // A 422 is our bug, not a transient failure. This pins one dispatch to one
    // toast with the agreed copy; it does not — and cannot — observe whether a
    // caller re-issues the request, so it says nothing about looping.
    await dispatchProposeFailure(asError({ status: 422, data: {} }))

    expect(showNotification).toHaveBeenCalledTimes(1)
    expect(lastNotification().message).toBe(CGW_ERROR_FALLBACK)
  })

  it('shows the banned-Safe copy for a 451', async () => {
    await dispatchProposeFailure(asError({ status: 451, data: {} }))

    expect(lastNotification().message).toBe('This Safe Account is not available.')
  })

  it('leaves an unmapped failure (404) on the existing copy', async () => {
    await dispatchProposeFailure(asError({ status: 404, data: { message: 'Not found' } }))

    const notification = lastNotification()
    expect(notification.message).toContain('Failed to add to queue')
    expect(notification.detailedMessage).toBe('Not found')
  })

  it('prefers the rate-limit copy over the CGW copy for a 429-carrying error, as the inline alert does', async () => {
    // A throttled request matches both classifiers: it is a viem rate-limit
    // error AND an HTTP 429 the CGW map covers. `TxSubmitError` answers with
    // the rate-limit copy, so the toast must too — otherwise one failure reads
    // two different ways depending on where the user sees it (WA-3252).
    // Swapping these two branches back breaks this test.
    await dispatchProposeFailure(Object.assign(new BaseError('HTTP request failed.'), { status: 429 }))

    const notification = lastNotification()
    expect(notification.message).toBe(RATE_LIMIT_USER_MESSAGE)
    expect(notification.message).not.toBe(CGW_ERROR_FALLBACK)
    // The support reference still carries the status, exactly as the inline
    // alert's code-only reference does.
    expect(notification.detailedMessage).toBeUndefined()
  })
})

describe('useTxNotifications — a gas limit below the intrinsic minimum (WA-3523)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsTxFlowOpen = false
  })

  it('names the minimum needed and keeps the raw payload out of the toast', async () => {
    renderHook(() => useTxNotifications())

    act(() => {
      txDispatch(TxEvent.FAILED, {
        txId: '0x1',
        nonce: 1,
        chainId: '1',
        safeAddress: '0x0000000000000000000000000000000000000001',
        error: new Error(
          'The contract function "execTransaction" reverted with the following reason:\nintrinsic gas too low: gas 21000, minimum needed 25484',
        ),
      })
    })

    await waitFor(() => expect(showNotification).toHaveBeenCalled())

    const notification = lastNotification()
    expect(notification.message).toBe(
      'Gas limit too low. Minimum needed: 25,484. Increase the gas limit and try again.',
    )
    expect(notification.detailedMessage).toBeUndefined()
    expect(JSON.stringify(notification)).not.toContain('execTransaction')
    expect(JSON.stringify(notification)).not.toContain('intrinsic gas')
  })
})

describe('useTxNotifications — errors the tx flow already shows inline', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsTxFlowOpen = false
  })

  it('raises nothing at all for a failure while a flow is on screen', async () => {
    mockIsTxFlowOpen = true
    renderHook(() => useTxNotifications())

    await act(async () => {
      txDispatch(TxEvent.PROPOSE_FAILED, { error: asError({ status: 502, data: {} }) })
    })

    expect(showNotification).not.toHaveBeenCalled()
  })

  it('toasts a failure that arrives with no flow on screen', async () => {
    renderHook(() => useTxNotifications())

    act(() => {
      txDispatch(TxEvent.PROPOSE_FAILED, { error: new Error('boom') })
    })

    await waitFor(() => expect(lastNotification()).toMatchObject({ variant: 'error' }))
  })

  it('still toasts a success raised from inside the flow', async () => {
    mockIsTxFlowOpen = true
    renderHook(() => useTxNotifications())

    act(() => {
      txDispatch(TxEvent.PROPOSED, { txId: '0x1', nonce: 1, chainId: '1', safeAddress: PAGE_SAFE })
    })

    await waitFor(() => expect(lastNotification()).toMatchObject({ variant: 'success' }))
  })
})

describe('the Safe a toast links to', () => {
  const OTHER_SAFE = '0x2222222222222222222222222222222222222222'

  beforeEach(() => {
    vi.clearAllMocks()
    mockIsTxFlowOpen = false
  })

  it("links a proposal to the Safe the event names, not the page's Safe", async () => {
    renderHook(() => useTxNotifications())

    act(() => {
      txDispatch(TxEvent.PROPOSED, {
        txId: 'multisig_0x2_0xabc',
        nonce: 3,
        chainId: '11155111',
        safeAddress: OTHER_SAFE,
      })
    })

    await waitFor(() =>
      expect(lastNotification()).toMatchObject({
        link: { href: { query: { id: 'multisig_0x2_0xabc', safe: `sep:${OTHER_SAFE}` } } },
      }),
    )
    expect(mockGetTxDetails).toHaveBeenCalledWith({ chainId: '11155111', id: 'multisig_0x2_0xabc' })
  })

  it('does the same for a confirmation, which already named its Safe', async () => {
    renderHook(() => useTxNotifications())

    act(() => {
      txDispatch(TxEvent.SIGNATURE_PROPOSED, {
        txId: 'multisig_0x2_0xdef',
        nonce: 3,
        signerAddress: PAGE_SAFE,
        chainId: '11155111',
        safeAddress: OTHER_SAFE,
      })
    })

    await waitFor(() =>
      expect(lastNotification()).toMatchObject({ link: { href: { query: { safe: `sep:${OTHER_SAFE}` } } } }),
    )
  })

  it('links nowhere when the event names a chain the app does not know, rather than mixing in the page chain', async () => {
    renderHook(() => useTxNotifications())

    act(() => {
      txDispatch(TxEvent.PROPOSED, {
        txId: 'multisig_0x3_0x999',
        nonce: 3,
        chainId: '999',
        safeAddress: OTHER_SAFE,
      })
    })

    await waitFor(() => expect(lastNotification()).toMatchObject({ groupKey: 'multisig_0x3_0x999' }))
    expect(lastNotification().link).toBeUndefined()
    expect(mockGetTxDetails).toHaveBeenCalledWith({ chainId: '999', id: 'multisig_0x3_0x999' })
  })

  it("falls back to the page's Safe for an event that names none", async () => {
    renderHook(() => useTxNotifications())

    act(() => {
      txDispatch(TxEvent.SIGN_FAILED, { txId: 'multisig_0x1_0x123', error: new Error('boom') })
    })

    await waitFor(() =>
      expect(lastNotification()).toMatchObject({ link: { href: { query: { safe: `eth:${PAGE_SAFE}` } } } }),
    )
  })
})
