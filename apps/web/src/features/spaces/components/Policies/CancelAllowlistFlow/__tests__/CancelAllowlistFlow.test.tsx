import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { decodeMultiSendData } from '@safe-global/protocol-kit'
import type { PreviewTransactionDto } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { GATEWAY_URL } from '@/config/gateway'
import useWallet from '@/hooks/wallets/useWallet'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, render, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { buildAllowlistConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  createInvalidateRootTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import {
  buildAllowlistWorkspace,
  serveAllowlistRpc,
  serveAllowlistWorkspace,
  signedInState,
  type AllowlistWorkspace,
} from '../../mocks/allowlistWorkspace'
import type { CancelAllowlistRequest } from '../../utils/cancelAllowlistRequest'
import CancelAllowlistFlow from '..'

// The connected wallet comes from web3-onboard, which has no network equivalent.
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: jest.fn(),
  useSigner: () => null,
  useWalletContext: () => null,
}))

const makeRoot = (): string => faker.string.hexadecimal({ length: 64, casing: 'lower' })

const editCancel = (root: string, nonce?: number): CancelAllowlistRequest => ({
  change: 'edit',
  roots: [{ root, of: 'edit' }],
  nonce,
})

const removalCancel = (removalRoot: string, cleanupRoot: string): CancelAllowlistRequest => ({
  change: 'removal',
  roots: [
    { root: removalRoot, of: 'removal' },
    { root: cleanupRoot, of: 'cleanup' },
  ],
})

const recordPreviews = () => {
  const previews: PreviewTransactionDto[] = []
  server.use(
    http.post<{ chainId: string; safeAddress: string }, PreviewTransactionDto>(
      `${GATEWAY_URL}/v1/chains/:chainId/transactions/:safeAddress/preview`,
      async ({ request }) => {
        previews.push(await request.json())
        return HttpResponse.json({ message: 'Not under test' }, { status: 500 })
      },
    ),
  )
  return previews
}

const servePreview = () =>
  server.use(
    http.post<{ chainId: string; safeAddress: string }, PreviewTransactionDto>(
      `${GATEWAY_URL}/v1/chains/:chainId/transactions/:safeAddress/preview`,
      async ({ request }) => {
        const { to, operation } = await request.json()
        return HttpResponse.json({ txInfo: {}, txData: { to: { value: to }, operation } })
      },
    ),
  )

describe('CancelAllowlistFlow', () => {
  let workspace: AllowlistWorkspace

  const flow = (request: CancelAllowlistRequest) => (
    <CancelAllowlistFlow
      chainId={workspace.safe.chainId}
      safeAddress={workspace.safe.address.value}
      guardAddress={workspace.guardAddress}
      {...request}
    />
  )

  beforeEach(() => {
    workspace = buildAllowlistWorkspace()
    jest.mocked(useWallet).mockReturnValue(workspace.wallet)
    serveAllowlistWorkspace(workspace)
    serveAllowlistRpc(workspace)
  })

  it('should preview exactly one invalidateRoot call to the guard with the root of the edit, when an edit is cancelled', async () => {
    const previews = recordPreviews()
    const root = makeRoot()

    render(flow(editCancel(root)), { initialReduxState: signedInState() })

    await waitFor(() => expect(previews).toHaveLength(1), { timeout: 5_000 })
    expect(previews[0]).toMatchObject({
      to: workspace.guardAddress,
      value: '0',
      operation: 0,
      data: createInvalidateRootTx(workspace.guardAddress, root).data,
    })
  })

  it('should preview one batch that invalidates the root of the removal and then the root of the clean-up, when a removal is cancelled', async () => {
    const previews = recordPreviews()
    const removalRoot = makeRoot()
    const cleanupRoot = makeRoot()

    render(flow(removalCancel(removalRoot, cleanupRoot)), { initialReduxState: signedInState() })

    await waitFor(() => expect(previews).toHaveLength(1), { timeout: 5_000 })
    expect(previews[0].operation).toBe(1)
    expect(decodeMultiSendData(previews[0].data as `0x${string}`).map(({ to, data }) => ({ to, data }))).toEqual(
      [
        createInvalidateRootTx(workspace.guardAddress, removalRoot),
        createInvalidateRootTx(workspace.guardAddress, cleanupRoot),
      ].map(({ to, data }) => ({ to, data })),
    )
  })

  it('should name the edit and say that the current rules stay in force, when an edit is cancelled', async () => {
    servePreview()

    render(flow(editCancel(makeRoot())), { initialReduxState: signedInState() })

    const summary = await screen.findByTestId('cancel-allowlist-summary', {}, { timeout: 5_000 })
    expect(summary).toHaveTextContent('Cancel the requested edit of the allowlist.')
    expect(summary).toHaveTextContent(
      'The current rules stay in force. The edit is cancelled once this transaction is executed.',
    )
    expect(screen.getByTestId('modal-title')).toHaveTextContent('Cancel edit')
  })

  it('should name the removal, when a removal is cancelled', async () => {
    servePreview()

    render(flow(removalCancel(makeRoot(), makeRoot())), { initialReduxState: signedInState() })

    const summary = await screen.findByTestId('cancel-allowlist-summary', {}, { timeout: 5_000 })
    expect(summary).toHaveTextContent('Cancel the requested removal of the allowlist.')
    expect(screen.getByTestId('modal-title')).toHaveTextContent('Cancel removal')
  })

  it('should say that only one of the apply and the cancel can be executed, when the cancel takes the nonce of a queued apply', async () => {
    servePreview()

    render(flow(editCancel(makeRoot(), 7)), { initialReduxState: signedInState() })

    expect(await screen.findByTestId('cancel-allowlist-summary', {}, { timeout: 5_000 })).toHaveTextContent(
      'Only one of the apply and the cancel can be executed.',
    )
  })

  it('should not mention a shared nonce, when no apply is queued', async () => {
    servePreview()

    render(flow(editCancel(makeRoot())), { initialReduxState: signedInState() })

    expect(await screen.findByTestId('cancel-allowlist-summary', {}, { timeout: 5_000 })).not.toHaveTextContent(
      'Only one of the apply and the cancel can be executed.',
    )
  })

  it('should list each invalidateRoot call with the request its root belongs to, when a removal is cancelled', async () => {
    servePreview()
    const removalRoot = makeRoot()
    const cleanupRoot = makeRoot()
    const { user } = renderWithUserEvent(flow(removalCancel(removalRoot, cleanupRoot)), {
      initialReduxState: signedInState(),
    })
    const calls = await screen.findByTestId('allowlist-setup-actions', {}, { timeout: 5_000 })

    await user.click(within(calls).getByRole('button', { name: 'Expand all' }))

    const [first, second] = within(calls).getAllByTestId('invalidated-root')
    expect(first).toHaveTextContent('Root of the removal')
    expect(first).toHaveTextContent(shortenAddress(removalRoot))
    expect(second).toHaveTextContent('Root of the clean-up')
    expect(second).toHaveTextContent(shortenAddress(cleanupRoot))
  })

  it('should copy the full root of an invalidateRoot call from the button next to it', async () => {
    servePreview()
    const root = makeRoot()
    const { user } = renderWithUserEvent(flow(editCancel(root)), { initialReduxState: signedInState() })
    const calls = await screen.findByTestId('allowlist-setup-actions', {}, { timeout: 5_000 })
    await user.click(within(calls).getByRole('button', { name: 'Expand all' }))
    const writeText = jest.spyOn(navigator.clipboard, 'writeText')

    await user.click(within(within(calls).getByTestId('invalidated-root')).getByTestId('copy-btn-icon'))

    expect(writeText).toHaveBeenCalledWith(root)
  })

  it('should list the rules the server stored for the edit under its invalidateRoot call, when they hash to its root', async () => {
    servePreview()
    const recipient = fakerChecksummedAddress()
    const configurations = buildAllowlistConfigurations(workspace.safe.chainId, [
      { tokenAddress: fakerChecksummedAddress(), recipients: [recipient] },
    ])
    const request: CancelAllowlistRequest = {
      change: 'edit',
      roots: [{ root: getConfigurationRoot(configurations), of: 'edit', configurations }],
    }
    const { user } = renderWithUserEvent(flow(request), { initialReduxState: signedInState() })
    const calls = await screen.findByTestId('allowlist-setup-actions', {}, { timeout: 5_000 })

    await user.click(within(calls).getByRole('button', { name: 'Expand all' }))

    expect(within(calls).getAllByTestId('allowlist-rule')).toHaveLength(configurations.length)
    expect(within(calls).getByTestId('rule-allowed-recipients')).toHaveTextContent(recipient.slice(-4))
  })

  it('should warn and list no rules, when the rules the server stored do not hash to the root of the edit', async () => {
    servePreview()
    const configurations = buildAllowlistConfigurations(workspace.safe.chainId, [
      { tokenAddress: fakerChecksummedAddress(), recipients: [fakerChecksummedAddress()] },
    ])
    const request: CancelAllowlistRequest = {
      change: 'edit',
      roots: [{ root: makeRoot(), of: 'edit', configurations }],
    }
    const { user } = renderWithUserEvent(flow(request), { initialReduxState: signedInState() })
    const calls = await screen.findByTestId('allowlist-setup-actions', {}, { timeout: 5_000 })

    await user.click(within(calls).getByRole('button', { name: 'Expand all' }))

    expect(screen.getByTestId('allowlist-configuration-mismatch')).toHaveTextContent(
      "The rules from the server don't match this cancel",
    )
    expect(within(calls).queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })

  it('should list no rules for the edit and not warn, when the server stored none for its root', async () => {
    servePreview()
    const { user } = renderWithUserEvent(flow(editCancel(makeRoot())), { initialReduxState: signedInState() })
    const calls = await screen.findByTestId('allowlist-setup-actions', {}, { timeout: 5_000 })

    await user.click(within(calls).getByRole('button', { name: 'Expand all' }))

    expect(within(calls).getByTestId('invalidated-root')).toBeInTheDocument()
    expect(within(calls).queryByTestId('allowlist-rule')).not.toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-configuration-mismatch')).not.toBeInTheDocument()
  })

  it('should offer to propose the cancel and not to sign or execute it, when the wallet is a proposer and no signer of the Safe', async () => {
    const owner = fakerChecksummedAddress()
    const proposerWorkspace = { ...workspace, safe: { ...workspace.safe, owners: [{ value: owner }], threshold: 1 } }
    serveAllowlistWorkspace(proposerWorkspace)
    server.use(
      http.get(`${GATEWAY_URL}/v2/chains/:chainId/delegates`, () =>
        HttpResponse.json({
          results: [{ delegate: workspace.wallet.address, delegator: owner, label: faker.word.noun() }],
        }),
      ),
    )
    servePreview()

    const { user } = renderWithUserEvent(flow(editCancel(makeRoot())), { initialReduxState: signedInState() })

    await screen.findByTestId('cancel-allowlist-summary', {}, { timeout: 5_000 })
    await user.click(screen.getByRole('checkbox'))
    await user.click(await screen.findByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('button', { name: 'Propose transaction' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(Sign|Execute)/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Would you like to execute the transaction immediately?')).not.toBeInTheDocument()
  })
})
