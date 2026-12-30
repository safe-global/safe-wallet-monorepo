import type { Mock } from 'vitest'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { createElement, type PropsWithChildren } from 'react'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { cgwClient } from '@safe-global/store/gateway/cgwClient'
import { getStoreInstance } from '@/store'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { signedInAuthState } from '@/tests/builders/authState'
import {
  moduleExecutionDetailsBuilder,
  multisigExecutionDetailsBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { connectedWalletBuilder, walletContextBuilder } from '@/tests/builders/wallet'
import { WalletContext } from '@/components/common/WalletProvider/WalletContext'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import type { ExtendedSafeInfo } from '@safe-global/store/slices/SafeInfo/types'
import { useWorkspaceNote } from '../useWorkspaceNote'
import * as useChainsHooks from '@/hooks/useChains'

vi.mock('@/hooks/useChainId', () => ({ default: vi.fn() }))

const mockUseHasFeature = vi.spyOn(useChainsHooks, 'useHasFeature')
const mockUseChainId = (await import('@/hooks/useChainId')).default as Mock

const SPACE_ID = faker.string.uuid()
const CHAIN_ID = faker.string.numeric(3)

const multisigTx = (safeTxHash: string): TransactionDetails =>
  transactionDetailsBuilder()
    .with({ detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ safeTxHash }).build() })
    .build()

const respondWithNotes = (notes: WorkspaceNoteDto[]) => {
  const requests: URL[] = []
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/transactions/notes`, ({ request }) => {
      requests.push(new URL(request.url))
      return HttpResponse.json({ notes })
    }),
  )
  return requests
}

const respondWithRefusal = () => {
  const requests: URL[] = []
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/transactions/notes`, ({ request }) => {
      requests.push(new URL(request.url))
      return new HttpResponse(null, { status: 403 })
    }),
  )
  return requests
}

const notesQueryStatus = () =>
  Object.values(getStoreInstance().getState()[cgwClient.reducerPath].queries).find(
    (query) => query?.endpointName === 'spaceTransactionsGetNotesV1',
  )?.status

const keepSession = () =>
  server.use(
    http.get(`${GATEWAY_URL}/v1/auth/me`, () => HttpResponse.json({ id: faker.string.uuid(), authMethod: 'siwe' })),
  )

const walletWrapper = (wallet: ConnectedWallet | null) => {
  const signer = wallet && { address: wallet.address, chainId: wallet.chainId, provider: wallet.provider }
  const value = walletContextBuilder().with({ connectedWallet: wallet, signer }).build()
  const WalletWrapper = ({ children }: PropsWithChildren) => createElement(WalletContext.Provider, { value }, children)
  return WalletWrapper
}

const renderUseWorkspaceNote = (
  txDetails: TransactionDetails | undefined,
  {
    signedIn = true,
    spaceId = SPACE_ID,
    wallet = null,
    safe,
  }: { signedIn?: boolean; spaceId?: string | null; wallet?: ConnectedWallet | null; safe?: ExtendedSafeInfo } = {},
) =>
  renderHook(() => useWorkspaceNote(txDetails), {
    initialReduxState: {
      ...(safe ? { safeInfo: { data: safe, loading: false, loaded: true } } : {}),
      ...(signedIn ? { auth: signedInAuthState() } : {}),
    },
    routerProps: { query: spaceId ? { spaceId } : {} },
    wrapper: walletWrapper(wallet),
  })

describe('useWorkspaceNote', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockUseHasFeature.mockReturnValue(true)
    mockUseChainId.mockReturnValue(CHAIN_ID)
  })

  it('reads the note of the transaction from the Workspace in the URL', async () => {
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const note = workspaceNoteBuilder().with({ chainId: CHAIN_ID, safeTxHash }).build()
    const requests = respondWithNotes([note])

    const { result } = renderUseWorkspaceNote(multisigTx(safeTxHash))

    await waitFor(() => expect(result.current.note).toEqual(note))
    expect(result.current.noteRef).toEqual({ spaceId: SPACE_ID, chainId: CHAIN_ID, safeTxHash })
    expect(requests[0].searchParams.get('chainId')).toBe(CHAIN_ID)
    expect(requests[0].searchParams.get('safeTxHashes')).toBe(safeTxHash)
  })

  it('matches the safeTxHash whatever its case', async () => {
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const note = workspaceNoteBuilder().with({ safeTxHash: safeTxHash.toUpperCase() }).build()
    respondWithNotes([note])

    const { result } = renderUseWorkspaceNote(multisigTx(safeTxHash))

    await waitFor(() => expect(result.current.note).toEqual(note))
  })

  it('returns no note when the Workspace has none for the transaction', async () => {
    const requests = respondWithNotes([])

    const { result } = renderUseWorkspaceNote(multisigTx(faker.string.hexadecimal({ length: 64 })))

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(result.current.note).toBeUndefined()
  })

  const notOwnerWallet = connectedWalletBuilder().with({ address: fakerChecksummedAddress() }).build()

  it.each<[string, ConnectedWallet | null]>([
    ['whose wallet is not an owner of the Safe', notOwnerWallet],
    ['with no wallet connected', null],
  ])('reads the note for a member %s', async (_, wallet) => {
    const safe = extendedSafeInfoBuilder()
      .with({ owners: [{ value: fakerChecksummedAddress() }] })
      .build()
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const note = workspaceNoteBuilder().with({ chainId: CHAIN_ID, safeTxHash }).build()
    respondWithNotes([note])

    const { result } = renderUseWorkspaceNote(multisigTx(safeTxHash), { wallet, safe })

    await waitFor(() => expect(result.current.note).toEqual(note))
  })

  it('returns no note, and throws nothing, when CGW refuses an invited or removed member with 403', async () => {
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const requests = respondWithRefusal()
    keepSession()

    const { result } = renderUseWorkspaceNote(multisigTx(safeTxHash))

    await waitFor(() => expect(notesQueryStatus()).toBe('rejected'))
    expect(requests).toHaveLength(1)
    expect(result.current).toEqual({ note: undefined, noteRef: { spaceId: SPACE_ID, chainId: CHAIN_ID, safeTxHash } })
  })

  it.each<[string, { enabled?: boolean; signedIn?: boolean; spaceId?: string | null }]>([
    ['WORKSPACE_NOTES is off', { enabled: false }],
    ['the user is signed out', { signedIn: false }],
    ['the Safe is open outside a Workspace', { spaceId: null }],
  ])('asks nothing when %s', async (_, { enabled = true, signedIn, spaceId }) => {
    mockUseHasFeature.mockReturnValue(enabled)
    const requests = respondWithNotes([workspaceNoteBuilder().build()])

    const { result } = renderUseWorkspaceNote(multisigTx(faker.string.hexadecimal({ length: 64 })), {
      signedIn,
      spaceId,
    })

    expect(result.current).toEqual({ note: undefined, noteRef: undefined })
    expect(requests).toHaveLength(0)
  })

  it('asks nothing for a transaction that is not a multisig transaction', () => {
    const requests = respondWithNotes([workspaceNoteBuilder().build()])
    const txDetails = transactionDetailsBuilder()
      .with({ detailedExecutionInfo: moduleExecutionDetailsBuilder().build() })
      .build()

    const { result } = renderUseWorkspaceNote(txDetails)

    expect(result.current.noteRef).toBeUndefined()
    expect(requests).toHaveLength(0)
  })
})
