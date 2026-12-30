import type { Mock } from 'vitest'
import { getAddress } from 'ethers'
import { faker } from '@faker-js/faker'
import { act } from '@testing-library/react-native'
import { getSdkError } from '@walletconnect/utils'
import type { IWalletKit, WalletKitTypes } from '@reown/walletkit'
import { renderHookWithStore, createTestStore } from '@/src/tests/test-utils'
import { useApproveProposal } from '../useApproveProposal'
import { selectSessions, selectPending, selectVerifyByTopic } from '../../store/walletKitSlice'
import type { RootState } from '@/src/store'

const safeAddress = getAddress(faker.finance.ethereumAddress()) as `0x${string}`

const makePending = (id: number): { id: number; proposal: WalletKitTypes.SessionProposal } => ({
  id,
  proposal: {
    id,
    params: {
      proposer: { metadata: { name: 'dApp', url: 'https://dapp.test', icons: [] } },
      requiredNamespaces: { eip155: { chains: ['eip155:1'], methods: [], events: [] } },
      optionalNamespaces: {},
    },
    verifyContext: { verified: { validation: 'VALID', origin: 'https://dapp.test', isScam: false } },
  } as unknown as WalletKitTypes.SessionProposal,
})

const storeWithSafe = () =>
  createTestStore({
    activeSafe: { address: safeAddress, chainId: '1' },
    safes: { [safeAddress]: { '1': {} } } as never,
  })

describe('useApproveProposal', () => {
  it('approves the proposal, stores the session, and clears the pending item', async () => {
    const session = { topic: 'topic-1', namespaces: {} }
    const wk = {
      approveSession: vi.fn().mockResolvedValue(session),
      rejectSession: vi.fn().mockResolvedValue(undefined),
    } as unknown as IWalletKit & { approveSession: Mock }
    const store = storeWithSafe()
    const { result } = renderHookWithStore(() => useApproveProposal(wk), store)

    await act(async () => {
      await result.current.approve(makePending(2))
    })

    expect(wk.approveSession).toHaveBeenCalledTimes(1)
    const arg = wk.approveSession.mock.calls[0][0]
    expect(arg.id).toBe(2)
    expect(arg.namespaces.eip155.accounts).toEqual(['eip155:1:' + safeAddress])
    expect(arg.sessionProperties).toBeDefined()
    expect(selectSessions(store.getState() as RootState)).toHaveLength(1)
    expect(selectPending(store.getState() as RootState)).toHaveLength(0)
    expect(selectVerifyByTopic(store.getState() as RootState)[session.topic]).toBe('verified')
    expect(store.getState().toast.queue).toContainEqual(expect.objectContaining({ message: 'Connected to app' }))
  })

  it('shows an error toast and rejects when approveSession fails', async () => {
    const wk = {
      approveSession: vi.fn().mockRejectedValue(new Error('boom')),
      rejectSession: vi.fn().mockResolvedValue(undefined),
    } as unknown as IWalletKit & { rejectSession: Mock }
    const store = storeWithSafe()
    const { result } = renderHookWithStore(() => useApproveProposal(wk), store)

    await act(async () => {
      await result.current.approve(makePending(3))
    })

    expect(store.getState().toast.queue).toContainEqual(
      expect.objectContaining({ message: 'Connection to app failed', variant: 'error' }),
    )
    expect(wk.rejectSession).toHaveBeenCalledWith({ id: 3, reason: getSdkError('USER_REJECTED') })
  })

  it('rejects without approving when there is no active Safe', async () => {
    const wk = {
      approveSession: vi.fn(),
      rejectSession: vi.fn().mockResolvedValue(undefined),
    } as unknown as IWalletKit & { approveSession: Mock; rejectSession: Mock }
    const { result } = renderHookWithStore(() => useApproveProposal(wk), createTestStore({}))

    await act(async () => {
      await result.current.approve(makePending(4))
    })

    expect(wk.rejectSession).toHaveBeenCalledWith({ id: 4, reason: getSdkError('USER_REJECTED') })
    expect(wk.approveSession).not.toHaveBeenCalled()
  })
})
