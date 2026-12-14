import React from 'react'
import { act, fireEvent, waitFor } from '@testing-library/react-native'
import { getAddress } from 'ethers'
import { faker } from '@faker-js/faker'
import { renderWithStore, createTestStore } from '@/src/tests/test-utils'
import { RequestSheetHost } from '../RequestSheetHost'
import { pushPending, rejectPending, selectPending, walletKitSliceName } from '../../store/walletKitSlice'
import type { RootState } from '@/src/store'
import type { IWalletKit, WalletKitTypes } from '@reown/walletkit'

const mockPresent = jest.fn()
const mockDismiss = jest.fn()
// Captures the latest onDismiss prop so tests can simulate a swipe-down / backdrop dismissal.
let mockOnDismiss: (() => void | Promise<void>) | undefined
// Captures the latest modal props so tests can assert sizing configuration.
let mockModalProps: Record<string, unknown> | undefined
// Captures the latest scroll-container props so tests can assert the clipping fallback.
let mockScrollProps: Record<string, unknown> | undefined

// Local mock to capture imperative present/dismiss + render the footer (overrides the global mock).
jest.mock('@gorhom/bottom-sheet', () => {
  const react = jest.requireActual('react')
  const { View } = jest.requireActual('react-native')
  const BottomSheetModal = react.forwardRef(
    (
      props: {
        children?: React.ReactNode
        onDismiss?: () => void | Promise<void>
        footerComponent?: (p: object) => React.ReactNode
      },
      ref: React.Ref<unknown>,
    ) => {
      react.useImperativeHandle(ref, () => ({ present: mockPresent, dismiss: mockDismiss }))
      mockOnDismiss = props.onDismiss
      mockModalProps = props
      return (
        <View>
          {props.children}
          {props.footerComponent ? props.footerComponent({}) : null}
        </View>
      )
    },
  )
  const BottomSheetScrollView = ({ children, ...props }: { children?: React.ReactNode }) => {
    mockScrollProps = props
    return <View>{children}</View>
  }
  return {
    __esModule: true,
    default: View,
    BottomSheetModal,
    BottomSheetModalProvider: View,
    BottomSheetView: View,
    BottomSheetScrollView,
    BottomSheetFooter: View,
  }
})

// The component no longer calls the SDK directly — it dispatches rejectPending and the
// walletKit listener (tested in walletKitListeners.test) owns the response. A truthy walletKit
// prop is all these tests need; the approve-flow tests pass their own mock instead.
const fakeWalletKit = {} as unknown as IWalletKit

const rejectPendingActionFor = (item: { id: number; kind: string }) =>
  expect.objectContaining({ type: rejectPending.type, payload: expect.objectContaining(item) })

const safeAddress = getAddress(faker.finance.ethereumAddress()) as `0x${string}`

type Verified = { validation: 'VALID' | 'UNKNOWN' | 'INVALID'; origin?: string; isScam?: boolean }

const VALID: Verified = { validation: 'VALID' }

const fakeProposal = (id: number, verified: Verified = VALID): WalletKitTypes.SessionProposal =>
  ({
    id,
    params: {
      proposer: { metadata: { name: 'dApp', url: 'https://dapp.test', icons: [] } },
      requiredNamespaces: { eip155: { chains: ['eip155:1'], methods: [], events: [] } },
      optionalNamespaces: {},
    },
    verifyContext: { verified },
  }) as unknown as WalletKitTypes.SessionProposal

const proposalStore = (id: number, verified: Verified = VALID, nextId?: number) =>
  createTestStore({
    activeSafe: { address: safeAddress, chainId: '1' },
    safes: { [safeAddress]: { '1': {} } },
    [walletKitSliceName]: {
      sessions: {},
      pending: [
        { kind: 'proposal', id, proposal: fakeProposal(id, verified) },
        ...(nextId === undefined ? [] : [{ kind: 'proposal', id: nextId, proposal: fakeProposal(nextId, verified) }]),
      ],
      outstandingRequests: {},
    },
  } as never)

const approvingWalletKit = () =>
  ({
    approveSession: jest.fn().mockResolvedValue({ topic: 'topic-1', namespaces: {} }),
    rejectSession: jest.fn().mockResolvedValue(undefined),
  }) as unknown as IWalletKit & { approveSession: jest.Mock }

const getPending = (store: ReturnType<typeof createTestStore>) => selectPending(store.getState() as RootState)

describe('RequestSheetHost', () => {
  beforeEach(() => {
    mockPresent.mockClear()
    mockDismiss.mockClear()
    mockOnDismiss = undefined
    mockModalProps = undefined
    mockScrollProps = undefined
  })

  it('sizes the sheet dynamically to its content instead of fixed snap points', () => {
    const store = proposalStore(9)
    renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)

    expect(mockModalProps?.enableDynamicSizing).toBe(true)
    expect(mockModalProps?.snapPoints).toBeUndefined()
  })

  it('keeps a bounce-free scroll fallback so clamped content (large font scales) cannot clip', () => {
    const store = proposalStore(9)
    renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)

    expect(mockScrollProps?.bounces).toBe(false)
    expect(mockScrollProps?.overScrollMode).toBe('never')
  })

  it('never presents while pending is empty', () => {
    const store = createTestStore({
      [walletKitSliceName]: { sessions: {}, pending: [], outstandingRequests: {} },
    } as never)
    renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)
    expect(mockPresent).not.toHaveBeenCalled()
  })

  it('presents when a request is enqueued', () => {
    const store = createTestStore({
      [walletKitSliceName]: { sessions: {}, pending: [], outstandingRequests: {} },
    } as never)
    renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)

    act(() => {
      store.dispatch(
        pushPending({
          kind: 'request',
          id: 1,
          topic: 't',
          chainId: 'eip155:1',
          method: 'eth_sendTransaction',
          params: {},
        }),
      )
    })

    expect(mockPresent).toHaveBeenCalled()
  })

  it('dismisses when there is no current request', () => {
    const store = createTestStore({
      [walletKitSliceName]: {
        sessions: {},
        pending: [
          { kind: 'request', id: 1, topic: 't', chainId: 'eip155:1', method: 'eth_sendTransaction', params: {} },
        ],
        outstandingRequests: {},
      },
    } as never)
    renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)
    mockPresent.mockClear()

    act(() => {
      store.dispatch({ type: 'walletKit/removePending', payload: { id: 1, kind: 'request' } })
    })

    expect(mockDismiss).toHaveBeenCalled()
  })

  it('wires the footer Connect button to the approve flow', async () => {
    // Approve internals (namespaces, toast-on-failure, etc.) are covered by useApproveProposal's
    // own test; here we only assert the footer button is wired to it.
    const walletKit = {
      approveSession: jest.fn().mockResolvedValue({ topic: 'topic-1', namespaces: {} }),
      rejectSession: jest.fn().mockResolvedValue(undefined),
    } as unknown as IWalletKit & { approveSession: jest.Mock }
    const store = proposalStore(2)
    const { getByTestId } = renderWithStore(<RequestSheetHost walletKit={walletKit} />, store)

    fireEvent.press(getByTestId('wc-proposal-connect'))

    await waitFor(() => expect(walletKit.approveSession).toHaveBeenCalledTimes(1))
    expect(walletKit.approveSession.mock.calls[0][0].id).toBe(2)
    await waitFor(() => expect(getPending(store)).toHaveLength(0))
  })

  it('blocks Connect for a dApp flagged as a known scam', () => {
    const walletKit = approvingWalletKit()
    const store = proposalStore(11, { validation: 'VALID', isScam: true })
    const { getByTestId } = renderWithStore(<RequestSheetHost walletKit={walletKit} />, store)

    fireEvent.press(getByTestId('wc-proposal-connect'))

    expect(getByTestId('wc-proposal-connect')).toBeDisabled()
    expect(walletKit.approveSession).not.toHaveBeenCalled()
  })

  it('keeps Connect disabled for a mismatched domain until the risk is acknowledged', () => {
    const store = proposalStore(12, { validation: 'INVALID', origin: 'https://evil.example' })
    const { getByTestId } = renderWithStore(<RequestSheetHost walletKit={approvingWalletKit()} />, store)

    expect(getByTestId('wc-proposal-connect')).toBeDisabled()

    fireEvent.press(getByTestId('wc-proposal-risk-acknowledgement'))

    expect(getByTestId('wc-proposal-connect')).toBeEnabled()
  })

  it('connects to a mismatched domain once the risk is acknowledged', async () => {
    const walletKit = approvingWalletKit()
    const store = proposalStore(13, { validation: 'INVALID', origin: 'https://evil.example' })
    const { getByTestId } = renderWithStore(<RequestSheetHost walletKit={walletKit} />, store)

    fireEvent.press(getByTestId('wc-proposal-risk-acknowledgement'))
    fireEvent.press(getByTestId('wc-proposal-connect'))

    await waitFor(() => expect(walletKit.approveSession).toHaveBeenCalledTimes(1))
  })

  it('does not carry a risk acknowledgement over to the next queued proposal', async () => {
    const store = proposalStore(14, { validation: 'INVALID', origin: 'https://evil.example' }, 15)
    const { getByTestId } = renderWithStore(<RequestSheetHost walletKit={approvingWalletKit()} />, store)

    fireEvent.press(getByTestId('wc-proposal-risk-acknowledgement'))
    fireEvent.press(getByTestId('wc-proposal-connect'))
    await waitFor(() => expect(getPending(store)).toHaveLength(1))

    expect(getByTestId('wc-proposal-connect')).toBeDisabled()
  })

  it('lets the user connect to an unverified domain without an acknowledgement', () => {
    const store = proposalStore(16, { validation: 'UNKNOWN', origin: 'https://dapp.test' })
    const { getByTestId, queryByTestId } = renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)

    expect(getByTestId('wc-proposal-connect')).toBeEnabled()
    expect(queryByTestId('wc-proposal-risk-acknowledgement')).toBeNull()
  })

  it('does not reject the proposal on dismiss while a connect is in flight', async () => {
    let resolveApprove!: (v: { topic: string; namespaces: object }) => void
    const approvePromise = new Promise<{ topic: string; namespaces: object }>((res) => {
      resolveApprove = res
    })
    const walletKit = {
      approveSession: jest.fn(() => approvePromise),
      rejectSession: jest.fn().mockResolvedValue(undefined),
    } as unknown as IWalletKit & { rejectSession: jest.Mock }
    const store = proposalStore(7)
    const dispatchSpy = jest.spyOn(store, 'dispatch')
    const { getByTestId } = renderWithStore(<RequestSheetHost walletKit={walletKit} />, store)

    // Start the connect (sets busy); approveSession stays pending.
    fireEvent.press(getByTestId('wc-proposal-connect'))

    // Dismissing mid-flight must NOT reject — approve owns the outcome.
    await act(async () => {
      await mockOnDismiss?.()
    })
    expect(dispatchSpy).not.toHaveBeenCalledWith(rejectPendingActionFor({ id: 7, kind: 'proposal' }))

    // Let the in-flight approve settle so the promise isn't left dangling.
    await act(async () => {
      resolveApprove({ topic: 'topic-7', namespaces: {} })
      await approvePromise
    })
  })

  it('opens the permissions panel and swaps the footer CTA to "Got it", restoring Connect on dismiss', () => {
    const store = proposalStore(5)
    const { getByTestId, queryByTestId, getByText } = renderWithStore(
      <RequestSheetHost walletKit={fakeWalletKit} />,
      store,
    )

    // Proposal view: Connect in the footer.
    expect(getByTestId('wc-proposal-connect')).toBeTruthy()

    // Tapping the domain pill swaps in the permissions panel + the "Got it" footer.
    fireEvent.press(getByTestId('wc-proposal-domain'))
    expect(getByText('This domain has been verified.')).toBeTruthy()
    expect(getByTestId('wc-permissions-dismiss')).toBeTruthy()
    expect(queryByTestId('wc-proposal-connect')).toBeNull()

    // "Got it" returns to the proposal view.
    fireEvent.press(getByTestId('wc-permissions-dismiss'))
    expect(getByTestId('wc-proposal-connect')).toBeTruthy()
    expect(queryByTestId('wc-permissions-dismiss')).toBeNull()
  })

  it('dispatches rejectPending for the proposal when the sheet is dismissed', async () => {
    const store = createTestStore({
      [walletKitSliceName]: {
        sessions: {},
        pending: [{ kind: 'proposal', id: 2, proposal: fakeProposal(2) }],
        outstandingRequests: {},
      },
    } as never)
    const dispatchSpy = jest.spyOn(store, 'dispatch')
    renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)

    await act(async () => {
      await mockOnDismiss?.()
    })

    expect(dispatchSpy).toHaveBeenCalledWith(rejectPendingActionFor({ id: 2, kind: 'proposal' }))
  })

  it('dispatches rejectPending for a request when the sheet is dismissed', async () => {
    const store = createTestStore({
      [walletKitSliceName]: {
        sessions: {},
        pending: [
          { kind: 'request', id: 3, topic: 'topic-1', chainId: 'eip155:1', method: 'eth_sendTransaction', params: {} },
        ],
        outstandingRequests: {},
      },
    } as never)
    const dispatchSpy = jest.spyOn(store, 'dispatch')
    renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)

    await act(async () => {
      await mockOnDismiss?.()
    })

    expect(dispatchSpy).toHaveBeenCalledWith(rejectPendingActionFor({ id: 3, kind: 'request' }))
  })

  it('does nothing on dismiss when there is no current request', async () => {
    const store = createTestStore({
      [walletKitSliceName]: { sessions: {}, pending: [], outstandingRequests: {} },
    } as never)
    const dispatchSpy = jest.spyOn(store, 'dispatch')
    renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)

    await act(async () => {
      await mockOnDismiss?.()
    })

    expect(dispatchSpy).not.toHaveBeenCalledWith(expect.objectContaining({ type: rejectPending.type }))
  })

  it('renders the Reject/Review footer for a tx request and wires Reject to rejectPending', () => {
    const store = createTestStore({
      activeSafe: { address: safeAddress, chainId: '1' },
      [walletKitSliceName]: {
        sessions: { 'topic-1': { peer: { metadata: { name: 'Uniswap', url: 'https://uniswap.org' } } } },
        pending: [
          { kind: 'request', id: 4, topic: 'topic-1', chainId: 'eip155:1', method: 'eth_sendTransaction', params: {} },
        ],
        outstandingRequests: {},
      },
    } as never)
    const dispatchSpy = jest.spyOn(store, 'dispatch')
    const { getByTestId } = renderWithStore(<RequestSheetHost walletKit={fakeWalletKit} />, store)

    expect(getByTestId('wc-tx-review')).toBeTruthy()
    fireEvent.press(getByTestId('wc-tx-reject'))

    expect(dispatchSpy).toHaveBeenCalledWith(rejectPendingActionFor({ id: 4, kind: 'request' }))
  })

  it('opens the permissions panel from the tx-request domain pill and restores Reject/Review on "Got it"', () => {
    const store = createTestStore({
      activeSafe: { address: safeAddress, chainId: '1' },
      [walletKitSliceName]: {
        sessions: { 'topic-1': { peer: { metadata: { name: 'Uniswap', url: 'https://uniswap.org' } } } },
        pending: [
          {
            kind: 'request',
            id: 6,
            topic: 'topic-1',
            chainId: 'eip155:1',
            method: 'eth_sendTransaction',
            params: {},
            verifyContext: { verified: { validation: 'VALID' } },
          },
        ],
        outstandingRequests: {},
      },
    } as never)
    const dispatchSpy = jest.spyOn(store, 'dispatch')
    const { getByTestId, queryByTestId, getByText } = renderWithStore(
      <RequestSheetHost walletKit={fakeWalletKit} />,
      store,
    )

    // Request view: Reject/Review in the footer.
    expect(getByTestId('wc-tx-review')).toBeTruthy()

    // Tapping the domain pill swaps in the permissions panel + the "Got it" footer.
    fireEvent.press(getByTestId('wc-tx-domain'))
    expect(getByText('This domain has been verified.')).toBeTruthy()
    expect(getByTestId('wc-permissions-dismiss')).toBeTruthy()
    expect(queryByTestId('wc-tx-review')).toBeNull()

    // "Got it" returns to the request view without responding to the dApp.
    fireEvent.press(getByTestId('wc-permissions-dismiss'))
    expect(getByTestId('wc-tx-review')).toBeTruthy()
    expect(dispatchSpy).not.toHaveBeenCalledWith(expect.objectContaining({ type: rejectPending.type }))
    expect(getPending(store)).toHaveLength(1)
  })
})
