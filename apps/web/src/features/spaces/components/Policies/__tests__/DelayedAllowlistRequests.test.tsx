import { faker } from '@faker-js/faker'
import { TxModalProvider } from '@/components/tx-flow'
import useWallet from '@/hooks/wallets/useWallet'
import { http, HttpResponse } from 'msw'
import type {
  PendingDelayedGuardPoliciesDto,
  PendingGuardPoliciesCancellationDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type {
  PreviewTransactionDto,
  Transaction,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { GATEWAY_URL } from '@/config/gateway'
import {
  createApplyConfigurationTx,
  createInvalidateRootTx,
  createRequestConfigurationTx,
  createSetGuardTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { server } from '@/tests/server'
import { multisigTransactionBuilder, queuedTransactionItem } from '@/tests/builders/queuedTransaction'
import {
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { fakerChecksummedAddress, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { mockErc20TransferDto } from '../mocks/activePolicies'
import {
  buildAllowlistWorkspace,
  delayedGuardRequest,
  erc20TransferConfiguration,
  pendingConfiguration,
  serveAllowlistRpc,
  serveAllowlistWorkspace,
  signedInState,
  type AllowlistWorkspace,
} from '../mocks/allowlistWorkspace'
import SpacePoliciesPage from '../Page'

// The connected wallet comes from web3-onboard, which has no network equivalent.
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: jest.fn(),
  useSigner: () => null,
  useWalletContext: () => null,
}))

const TEN_MINUTES = 600
const HOUR = 3_600
const DAY = 24 * HOUR
const nowSeconds = () => Math.floor(Date.now() / 1000)

const mockPush = jest.fn(() => Promise.resolve(true))

const renderPage = (workspace: AllowlistWorkspace) => {
  window.history.replaceState(null, '', `/spaces/policies?spaceId=${workspace.spaceId}`)
  return renderWithUserEvent(
    <TxModalProvider>
      <SpacePoliciesPage spaceId={workspace.spaceId} />
    </TxModalProvider>,
    { initialReduxState: signedInState(), routerProps: { query: { spaceId: workspace.spaceId }, push: mockPush } },
  )
}

const openOnlyRow = async ({ user }: ReturnType<typeof renderPage>) => {
  const [openButton, ...others] = await screen.findAllByTestId('policy-open-button')
  expect(others).toHaveLength(0)
  await user.click(openButton)
  return screen.findByRole('dialog')
}

/** `change` unset finds the row of the rules in force, which is in no change. */
const openRowWithStatus = async (
  { user }: ReturnType<typeof renderPage>,
  change: string | undefined,
  status: string,
) => {
  const row = (await screen.findAllByTestId('table-row')).find(
    (candidate) =>
      within(candidate).queryByTestId(/^policy-change-/)?.textContent === change &&
      within(candidate).getByTestId('policy-cell-status').textContent === status,
  )
  if (!row) {
    throw new Error(`No row with change ${change} and status ${status}`)
  }
  await user.click(within(row).getByTestId('policy-open-button'))
  return screen.findByRole('dialog')
}

const liveAllowlistDto = (workspace: AllowlistWorkspace, recipient: string) => {
  const contracts = { policyContract: fakerChecksummedAddress(), safePolicyGuard: workspace.guardAddress }
  return mockErc20TransferDto({
    enforcement: {
      via: 'guard',
      guards: { transactionGuard: contracts, moduleGuard: contracts },
      access: { target: fakerChecksummedAddress(), selector: '0xa9059cbb', operation: 'CALL' },
    },
    safe: { chainId: workspace.safe.chainId, address: workspace.safe.address.value },
    data: { tokenAddress: fakerChecksummedAddress(), recipients: [{ account: recipient, permission: 'ALWAYS' }] },
  })
}

const recordPreviews = () => {
  const previews: PreviewTransactionDto[] = []
  server.use(
    http.post<{ chainId: string; safeAddress: string }, PreviewTransactionDto>(
      `${GATEWAY_URL}/v1/chains/:chainId/transactions/:safeAddress/preview`,
      async ({ request }) => {
        const preview = await request.json()
        previews.push(preview)
        return HttpResponse.json({ txInfo: {}, txData: { to: { value: preview.to }, operation: preview.operation } })
      },
    ),
  )
  return previews
}

const queuedCancelOf = (
  { guardAddress }: AllowlistWorkspace,
  { safe, root }: PendingDelayedGuardPoliciesDto,
  nonce: number,
): PendingGuardPoliciesCancellationDto => ({
  kind: 'guard-policies-cancellation',
  status: 'in-signing',
  safe,
  guard: guardAddress,
  root,
  transaction: {
    safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
    nonce,
    confirmations: 1,
    confirmationsRequired: 2,
    proposedAt: nowSeconds() - TEN_MINUTES,
    proposer: null,
  },
})

const QUEUE_URL = `${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/transactions/queued`

const serveEmptyQueue = () => server.use(http.get(QUEUE_URL, () => HttpResponse.json({ results: [] })))

const serveQueuedTransaction = (txInfo: Transaction['txInfo'], details: TransactionDetails) => {
  const transaction = multisigTransactionBuilder().with({ txInfo }).build()
  server.use(
    http.get(QUEUE_URL, () => HttpResponse.json({ results: [queuedTransactionItem(transaction)] })),
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () => HttpResponse.json(details)),
  )
}

const serveQueuedGuardCall = (
  { guardAddress }: AllowlistWorkspace,
  data: string,
  safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' }),
) => {
  const details = transactionDetailsBuilder()
    .with({
      txData: transactionDataBuilder()
        .with({ to: { value: guardAddress }, hexData: data, operation: 0 })
        .build(),
      detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ safeTxHash }).build(),
    })
    .build()
  serveQueuedTransaction(
    {
      type: 'Custom',
      to: { value: guardAddress },
      dataSize: '68',
      value: '0',
      isCancellation: false,
      methodName: null,
    },
    details,
  )
  return safeTxHash
}

const serveQueuedGuardRemoval = ({ safe }: AllowlistWorkspace, nonce = safe.nonce) => {
  const safeAddress = safe.address.value
  const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
  const { data } = createSetGuardTx(safeAddress, ZERO_ADDRESS)
  const details = transactionDetailsBuilder()
    .with({
      safeAddress,
      txData: transactionDataBuilder()
        .with({ to: { value: safeAddress }, hexData: data, operation: 0 })
        .build(),
      detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ nonce, safeTxHash }).build(),
    })
    .build()
  serveQueuedTransaction(
    {
      type: 'SettingsChange',
      dataDecoded: { method: 'setGuard', parameters: null },
      settingsInfo: { type: 'DELETE_GUARD', guard: null },
    },
    details,
  )
  return safeTxHash
}

const queuedApplyOfEdit = (workspace: AllowlistWorkspace, nonce = workspace.safe.nonce) =>
  delayedGuardRequest(workspace, {
    status: 'application-in-signing',
    readyAt: nowSeconds() - HOUR,
    expiresAt: nowSeconds() + 6 * DAY,
    transaction: {
      safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
      nonce,
      confirmations: 1,
      confirmationsRequired: 2,
      proposedAt: nowSeconds() - HOUR,
      proposer: workspace.wallet.address,
    },
  })

const removalOf = (workspace: AllowlistWorkspace) => [
  {
    target: workspace.safe.address.value,
    selector: '0xe19a9dd9',
    operation: 0 as const,
    policy: fakerChecksummedAddress(),
    data: '0x',
    tokenMetadata: null,
  },
]

describe('Policies page with delayed allowlist requests', () => {
  let workspace: AllowlistWorkspace

  beforeEach(() => {
    workspace = buildAllowlistWorkspace()
    jest.mocked(useWallet).mockReturnValue(workspace.wallet)
    serveAllowlistRpc(workspace)
  })

  it('says a first allowlist can be applied once the waiting period is over, with apply disabled', async () => {
    serveAllowlistWorkspace(workspace, {
      pending: [
        delayedGuardRequest(workspace, { readyAt: nowSeconds() + TEN_MINUTES, expiresAt: nowSeconds() + 7 * DAY }),
      ],
    })
    const view = renderPage(workspace)

    const drawer = await openOnlyRow(view)

    expect(within(drawer).getByText(/^Your allowlist can be applied in (9|10) minutes$/)).toBeInTheDocument()
    expect(within(drawer).getByText('Waiting period')).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: /^Apply in (9|10) minutes$/ })).toBeDisabled()
  })

  it('lets a signer open the apply flow once the delay is over', async () => {
    serveAllowlistWorkspace(workspace, {
      pending: [delayedGuardRequest(workspace, { readyAt: nowSeconds() - HOUR, expiresAt: nowSeconds() + 6 * DAY })],
    })
    const view = renderPage(workspace)

    const drawer = await openOnlyRow(view)
    expect(within(drawer).getByText('Your allowlist is ready to apply')).toBeInTheDocument()
    expect(within(drawer).getByText('Apply window')).toBeInTheDocument()
    const review = await within(drawer).findByRole('button', { name: 'Review transaction' })
    await waitFor(() => expect(review).toBeEnabled())
    expect(within(drawer).getByText('Any signer or proposer can start this transaction.')).toBeInTheDocument()
    expect(within(drawer).queryByRole('button', { name: /^Cancel/ })).not.toBeInTheDocument()
    await view.user.click(review)

    expect(await screen.findByRole('dialog')).toHaveTextContent('Allowlist')
    await waitFor(() => expect(screen.queryByText('Your allowlist is ready to apply')).not.toBeInTheDocument())
  })

  it('should, when the wallet is a proposer and no signer of the Safe, let it open the apply flow once the delay is over', async () => {
    const owner = fakerChecksummedAddress()
    const proposerWorkspace = { ...workspace, safe: { ...workspace.safe, owners: [{ value: owner }] } }
    serveAllowlistWorkspace(proposerWorkspace, {
      pending: [
        delayedGuardRequest(proposerWorkspace, { readyAt: nowSeconds() - HOUR, expiresAt: nowSeconds() + 6 * DAY }),
      ],
    })
    const requestedProposersOf = jest.fn()
    server.use(
      http.get(`${GATEWAY_URL}/v2/chains/:chainId/delegates`, ({ request }) => {
        requestedProposersOf(new URL(request.url).searchParams.get('safe'))
        return HttpResponse.json({
          results: [{ delegate: workspace.wallet.address, delegator: owner, label: faker.word.noun() }],
        })
      }),
    )
    const view = renderPage(proposerWorkspace)

    const drawer = await openOnlyRow(view)
    await waitFor(() => expect(requestedProposersOf).toHaveBeenCalledWith(proposerWorkspace.safe.address.value))
    const review = within(drawer).getByRole('button', { name: 'Review transaction' })
    await waitFor(() => expect(review).toBeEnabled())
    await view.user.click(review)

    expect(await screen.findByRole('dialog')).toHaveTextContent('Allowlist')
    await waitFor(() => expect(screen.queryByText('Your allowlist is ready to apply')).not.toBeInTheDocument())
  })

  it('should, when a first setup was never applied in time, report it as expired and offer only to discard it', async () => {
    serveAllowlistWorkspace(workspace, {
      pending: [
        delayedGuardRequest(workspace, {
          status: 'expired',
          readyAt: nowSeconds() - 8 * DAY,
          expiresAt: nowSeconds() - DAY,
        }),
      ],
    })
    const view = renderPage(workspace)

    const drawer = await openOnlyRow(view)

    expect(within(drawer).getByText('Your allowlist expired')).toBeInTheDocument()
    expect(within(drawer).getByText('Request')).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Discard' })).toBeInTheDocument()
    expect(within(drawer).queryByRole('button', { name: /Apply|Review transaction/ })).not.toBeInTheDocument()
  })

  it('should, when the apply of an edit waits for signatures, show edit and apply pending with its signatures, and its panel counts them', async () => {
    serveAllowlistWorkspace(workspace, {
      pending: [
        delayedGuardRequest(workspace, {
          status: 'application-in-signing',
          readyAt: nowSeconds() - HOUR,
          expiresAt: nowSeconds() + 6 * DAY,
          transaction: {
            safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
            nonce: 3,
            confirmations: 1,
            confirmationsRequired: 2,
            proposedAt: nowSeconds() - HOUR,
            proposer: workspace.wallet.address,
          },
        }),
      ],
    })
    const view = renderPage(workspace)

    expect(await screen.findByTestId('policy-cell-status')).toHaveTextContent('Apply pending · 1/2')
    expect(within(screen.getByTestId('policy-cell-rule')).getByTestId(/^policy-change-/)).toHaveTextContent('Edit')
    const drawer = await openOnlyRow(view)

    expect(within(drawer).getByText('Pending signatures')).toBeInTheDocument()
    expect(within(drawer).getByText('1 of 2 signatures')).toBeInTheDocument()
  })

  it('should, when the fully signed apply waits for a lower nonce, keep it ready to execute and send the user to the queue first', async () => {
    serveAllowlistWorkspace(workspace, {
      pending: [
        delayedGuardRequest(workspace, {
          status: 'application-ready',
          readyAt: nowSeconds() - HOUR,
          expiresAt: nowSeconds() + 6 * DAY,
          transaction: {
            safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
            nonce: workspace.safe.nonce + faker.number.int({ min: 1, max: 5 }),
            confirmations: 2,
            confirmationsRequired: 2,
            proposedAt: nowSeconds() - HOUR,
            proposer: workspace.wallet.address,
          },
        }),
      ],
    })
    const view = renderPage(workspace)

    expect(await screen.findByTestId('policy-cell-status')).toHaveTextContent('Apply ready to execute')
    const drawer = await openOnlyRow(view)

    expect(
      await within(drawer).findByText(
        'First execute the transactions with a lower nonce in the queue of this Safe account.',
      ),
    ).toBeInTheDocument()
    expect(within(drawer).getByRole('link', { name: 'Open queue' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/transactions\/queue\?safe=sep(%3A|:)0x/),
    )
    expect(within(drawer).getByRole('button', { name: 'Review transaction' })).toBeDisabled()
  })

  it('should, when the Safe already has an allowlist, show the request as an edit in delay on a row of its own', async () => {
    serveAllowlistWorkspace(workspace, {
      active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
      pending: [
        delayedGuardRequest(workspace, { readyAt: nowSeconds() + TEN_MINUTES, expiresAt: nowSeconds() + 7 * DAY }),
      ],
    })
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, 'Edit', 'In delay')

    expect(within(drawer).getByText(/^Your changes can be applied in (9|10) minutes$/)).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: /^Apply in (9|10) minutes$/ })).toBeDisabled()
  })

  it('should, while an edit of the allowlist is in delay, keep the row of the rules in force active, with Edit held', async () => {
    serveAllowlistWorkspace(workspace, {
      active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
      pending: [
        delayedGuardRequest(workspace, { readyAt: nowSeconds() + TEN_MINUTES, expiresAt: nowSeconds() + 7 * DAY }),
      ],
    })
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, undefined, 'Active')

    expect(within(drawer).getByTestId('allowlist-status-tags')).toHaveTextContent(/^Active$/)
    expect(within(drawer).getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(
      within(drawer).getByText("A change to this allowlist is in progress. Wait until it's done to make another."),
    ).toBeInTheDocument()
  })

  it('should, when the request removes the allowlist, strike through the live recipients in the panel of the removal', async () => {
    const recipient = fakerChecksummedAddress()
    serveAllowlistWorkspace(workspace, {
      active: [liveAllowlistDto(workspace, recipient)],
      pending: [
        delayedGuardRequest(workspace, {
          readyAt: nowSeconds() + TEN_MINUTES,
          expiresAt: nowSeconds() + 7 * DAY,
          configurations: [
            {
              target: workspace.safe.address.value,
              selector: '0xe19a9dd9',
              operation: 0,
              policy: fakerChecksummedAddress(),
              data: '0x',
              tokenMetadata: null,
            },
          ],
        }),
      ],
    })
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, 'Removal', 'In delay')
    const [listed, ...others] = within(drawer).getAllByTestId('allowlist-recipient')

    expect(others).toHaveLength(0)
    expect(listed).toHaveTextContent(recipient.slice(0, 6))
    expect(within(listed).getByText('Removed')).toBeInTheDocument()
  })

  it('should, when the removal expired, list the live recipients in its panel without marking them removed', async () => {
    const recipient = fakerChecksummedAddress()
    serveAllowlistWorkspace(workspace, {
      active: [liveAllowlistDto(workspace, recipient)],
      pending: [
        delayedGuardRequest(workspace, {
          status: 'expired',
          readyAt: nowSeconds() - 8 * DAY,
          expiresAt: nowSeconds() - DAY,
          configurations: [
            {
              target: workspace.safe.address.value,
              selector: '0xe19a9dd9',
              operation: 0,
              policy: fakerChecksummedAddress(),
              data: '0x',
              tokenMetadata: null,
            },
          ],
        }),
      ],
    })
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, 'Removal', 'Expired')
    const [listed, ...others] = within(drawer).getAllByTestId('allowlist-recipient')

    expect(within(drawer).getByRole('alert')).toHaveTextContent('Your removal expired')
    expect(others).toHaveLength(0)
    expect(listed).toHaveTextContent(recipient.slice(0, 6))
    expect(within(drawer).queryByText('Removed')).not.toBeInTheDocument()
  })

  it('should, when an expired edit with no apply left in the queue is discarded, delete its stored request and show the allowlist as active again', async () => {
    const expired = delayedGuardRequest(workspace, {
      status: 'expired',
      readyAt: nowSeconds() - 8 * DAY,
      expiresAt: nowSeconds() - DAY,
    })
    serveAllowlistWorkspace(workspace, {
      active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
      pending: [expired],
    })
    const deletedRoots: string[] = []
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/transactions/queued`, () =>
        HttpResponse.json({ results: [] }),
      ),
      http.delete(
        `${GATEWAY_URL}/v1/spaces/:spaceId/chains/:chainId/safes/:safeAddress/policies/requests/:root`,
        ({ params }) => {
          deletedRoots.push(String(params.root))
          server.use(
            http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/pending`, () =>
              HttpResponse.json([{ ...expired, configurations: null }]),
            ),
          )
          return new HttpResponse(null, { status: 204 })
        },
      ),
    )
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, 'Edit', 'Expired')
    const discard = within(drawer).getByRole('button', { name: 'Discard' })
    await waitFor(() => expect(discard).toBeEnabled())
    await view.user.click(discard)

    await waitFor(() => expect(screen.getByTestId('policy-cell-status')).toHaveTextContent('Active'))
    expect(deletedRoots).toEqual([expired.root])
  })

  describe('cancelling a requested change', () => {
    it('should, when a signer cancels an edit in delay, open a transaction that invalidates the root of the edit', async () => {
      const edit = delayedGuardRequest(workspace, {
        readyAt: nowSeconds() + TEN_MINUTES,
        expiresAt: nowSeconds() + 7 * DAY,
      })
      serveAllowlistWorkspace(workspace, {
        active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
        pending: [edit],
      })
      const previews = recordPreviews()
      const view = renderPage(workspace)

      const drawer = await openRowWithStatus(view, 'Edit', 'In delay')
      const cancel = within(drawer).getByRole('button', { name: 'Cancel edit' })
      await waitFor(() => expect(cancel).toBeEnabled())
      await view.user.click(cancel)

      await waitFor(() => expect(previews).toHaveLength(1), { timeout: 5_000 })
      expect(previews[0]).toMatchObject({
        ...createInvalidateRootTx(workspace.guardAddress, edit.root),
        operation: 0,
      })
      expect(await screen.findByTestId('cancel-allowlist-summary')).toHaveTextContent(
        'Cancel the requested edit of the allowlist.',
      )
    })

    it('should, when a signer cancels an edit whose stored rules hash to its root, list those rules in the review', async () => {
      const recipient = fakerChecksummedAddress()
      const configurations = [erc20TransferConfiguration(fakerChecksummedAddress(), [recipient])]
      serveAllowlistWorkspace(workspace, {
        active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
        pending: [
          delayedGuardRequest(workspace, {
            root: getConfigurationRoot(configurations),
            configurations: configurations.map((configuration) => pendingConfiguration(configuration)),
            readyAt: nowSeconds() + TEN_MINUTES,
            expiresAt: nowSeconds() + 7 * DAY,
          }),
        ],
      })
      recordPreviews()
      const view = renderPage(workspace)

      const drawer = await openRowWithStatus(view, 'Edit', 'In delay')
      const cancel = within(drawer).getByRole('button', { name: 'Cancel edit' })
      await waitFor(() => expect(cancel).toBeEnabled())
      await view.user.click(cancel)
      const calls = await screen.findByTestId('allowlist-setup-actions', {}, { timeout: 5_000 })
      await view.user.click(within(calls).getByRole('button', { name: 'Expand all' }))

      expect(within(calls).getAllByTestId('allowlist-rule')).toHaveLength(configurations.length)
      expect(within(calls).getByTestId('allowlist-recipient')).toHaveTextContent(recipient.slice(-4))
    })

    it('should, when a signer cancels a removal in delay, open one transaction that invalidates the one root of the removal', async () => {
      const removal = delayedGuardRequest(workspace, {
        readyAt: nowSeconds() + TEN_MINUTES,
        expiresAt: nowSeconds() + 7 * DAY,
        configurations: removalOf(workspace),
      })
      serveAllowlistWorkspace(workspace, {
        active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
        pending: [removal],
      })
      const previews = recordPreviews()
      const view = renderPage(workspace)

      const drawer = await openRowWithStatus(view, 'Removal', 'In delay')
      const cancel = within(drawer).getByRole('button', { name: 'Cancel removal' })
      await waitFor(() => expect(cancel).toBeEnabled())
      await view.user.click(cancel)

      await waitFor(() => expect(previews).toHaveLength(1), { timeout: 5_000 })
      expect(previews[0]).toMatchObject({
        ...createInvalidateRootTx(workspace.guardAddress, removal.root),
        operation: 0,
      })
    })

    it('should, when the apply of an edit is in the queue, offer the cancel and say that only one of the two can be executed', async () => {
      serveAllowlistWorkspace(workspace, {
        active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
        pending: [queuedApplyOfEdit(workspace)],
      })
      recordPreviews()
      const view = renderPage(workspace)

      const drawer = await openRowWithStatus(view, 'Edit', 'Apply pending · 1/2')
      await waitFor(() => expect(within(drawer).getByRole('button', { name: 'Cancel edit' })).toBeEnabled())
      await view.user.click(within(drawer).getByRole('button', { name: 'Cancel edit' }))

      expect(await screen.findByTestId('cancel-allowlist-summary', {}, { timeout: 5_000 })).toHaveTextContent(
        'Only one of the apply and the cancel can be executed.',
      )
    })

    it('should, when the change expired, offer no cancel but a discard', async () => {
      serveAllowlistWorkspace(workspace, {
        active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
        pending: [
          delayedGuardRequest(workspace, {
            status: 'expired',
            readyAt: nowSeconds() - 8 * DAY,
            expiresAt: nowSeconds() - DAY,
          }),
        ],
      })
      const view = renderPage(workspace)

      const drawer = await openRowWithStatus(view, 'Edit', 'Expired')

      expect(within(drawer).queryByRole('button', { name: /^Cancel/ })).not.toBeInTheDocument()
      expect(within(drawer).getByRole('button', { name: 'Discard' })).toBeInTheDocument()
    })
  })
})

describe('Policies page with the cancel of an allowlist edit in the queue', () => {
  let workspace: AllowlistWorkspace

  beforeEach(() => {
    workspace = buildAllowlistWorkspace()
    jest.mocked(useWallet).mockReturnValue(workspace.wallet)
    serveAllowlistRpc(workspace)
  })

  const serveEditReadyToApplyWithQueuedCancel = (cancelNonce: number) => {
    const edit = delayedGuardRequest(workspace, { readyAt: nowSeconds() - HOUR, expiresAt: nowSeconds() + 6 * DAY })
    serveAllowlistWorkspace(workspace, {
      active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
      pending: [edit, queuedCancelOf(workspace, edit, cancelNonce)],
    })
    recordPreviews()
  }

  const openApplyOfEdit = async (view: ReturnType<typeof renderPage>) => {
    const drawer = await openRowWithStatus(view, 'Edit', 'Ready to apply')
    const review = await within(drawer).findByRole('button', { name: 'Review transaction' })
    await waitFor(() => expect(review).toBeEnabled())
    await view.user.click(review)
  }

  it('should, when a signer starts the apply of the edit, say in the review that only one of the apply and the cancel can be executed', async () => {
    serveEditReadyToApplyWithQueuedCancel(workspace.safe.nonce + 2)
    const view = renderPage(workspace)

    await openApplyOfEdit(view)

    expect(await screen.findByTestId('apply-allowlist-summary', {}, { timeout: 5_000 })).toHaveTextContent(
      'Only one of the apply and the cancel can be executed.',
    )
  })

  it('should, when a signer starts the apply of the edit, fix the nonce of the apply at the nonce of the cancel', async () => {
    const cancelNonce = workspace.safe.nonce + 2
    serveEditReadyToApplyWithQueuedCancel(cancelNonce)
    const view = renderPage(workspace)

    await openApplyOfEdit(view)

    const nonce = await screen.findByTestId('nonce-fld', {}, { timeout: 5_000 })
    expect(nonce).toHaveTextContent(String(cancelNonce))
    expect(within(nonce).queryByRole('combobox')).not.toBeInTheDocument()
  })
})

describe('Policies page with an allowlist in force and a guard transaction in the queue of its Safe', () => {
  let workspace: AllowlistWorkspace

  beforeEach(() => {
    workspace = buildAllowlistWorkspace()
    jest.mocked(useWallet).mockReturnValue(workspace.wallet)
    serveAllowlistRpc(workspace)
  })

  const expiredEditOf = (configurations = [erc20TransferConfiguration(fakerChecksummedAddress(), [])]) =>
    delayedGuardRequest(workspace, {
      status: 'expired',
      root: getConfigurationRoot(configurations),
      configurations: configurations.map((configuration) => pendingConfiguration(configuration)),
      readyAt: nowSeconds() - 8 * DAY,
      expiresAt: nowSeconds() - DAY,
    })

  const servePending = (pending: NonNullable<Parameters<typeof serveAllowlistWorkspace>[1]>['pending']) =>
    serveAllowlistWorkspace(workspace, {
      active: [liveAllowlistDto(workspace, fakerChecksummedAddress())],
      pending,
    })

  const expectChangesDisabled = async (
    drawer: HTMLElement,
    reason = 'Execute, reject or delete the queued transaction of this allowlist first.',
  ) => {
    expect(await within(drawer).findByText(reason)).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(within(drawer).getByRole('button', { name: 'Remove' })).toBeDisabled()
  }

  const expectLinkToTransaction = async (
    view: ReturnType<typeof renderPage>,
    drawer: HTMLElement,
    safeTxHash: string,
  ) => {
    await view.user.click(within(drawer).getByRole('link', { name: 'View transaction' }))

    expect(mockPush).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^/transactions/tx\\?safe=sep(%3A|:)0x.*[?&]id=${safeTxHash}`)),
      expect.anything(),
      expect.anything(),
    )
  }

  it('should, when an edit expired with its cancel still queued, start no second edit and link to the cancel', async () => {
    const expired = expiredEditOf()
    const cancel = queuedCancelOf(workspace, expired, workspace.safe.nonce)
    servePending([expired, cancel])
    serveQueuedGuardCall(
      workspace,
      createInvalidateRootTx(workspace.guardAddress, expired.root).data,
      cancel.transaction.safeTxHash,
    )
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, undefined, 'Active')
    await expectChangesDisabled(drawer)
    await expectLinkToTransaction(view, drawer, cancel.transaction.safeTxHash)
  })

  it('should, when an edit expired with its apply still queued, disable Edit and Remove and link to the apply', async () => {
    const configurations = [erc20TransferConfiguration(fakerChecksummedAddress(), [fakerChecksummedAddress()])]
    servePending([expiredEditOf(configurations)])
    const applyHash = serveQueuedGuardCall(
      workspace,
      createApplyConfigurationTx(workspace.guardAddress, configurations).data,
    )
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, undefined, 'Active')
    await expectChangesDisabled(drawer)
    await expectLinkToTransaction(view, drawer, applyHash)
  })

  it('should, when an edit is queued, disable Edit and Remove and link to its transaction', async () => {
    servePending([])
    const root = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const requestHash = serveQueuedGuardCall(workspace, createRequestConfigurationTx(workspace.guardAddress, root).data)
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, undefined, 'Active')
    await expectChangesDisabled(drawer)
    await expectLinkToTransaction(view, drawer, requestHash)
  })

  it('should, when a queued transaction removes the guard of the Safe, disable Edit and Remove and link to that transaction', async () => {
    servePending([])
    const removalHash = serveQueuedGuardRemoval(workspace)
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, undefined, 'Active')
    await expectChangesDisabled(drawer, "A queued transaction changes this Safe's guard. Reject or delete it first.")
    await expectLinkToTransaction(view, drawer, removalHash)
  })

  const GUARD_NOTE = "A queued transaction changes this Safe's guard. Reject or delete it first."

  it('should, when an edit is ready to apply and a queued transaction removes the guard, disable the apply and the cancel and link to that transaction', async () => {
    servePending([delayedGuardRequest(workspace, { readyAt: nowSeconds() - HOUR, expiresAt: nowSeconds() + 6 * DAY })])
    const removalHash = serveQueuedGuardRemoval(workspace)
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, 'Edit', 'Ready to apply')

    expect(await within(drawer).findByText(GUARD_NOTE)).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Review transaction' })).toBeDisabled()
    expect(within(drawer).getByRole('button', { name: 'Cancel edit' })).toBeDisabled()
    await expectLinkToTransaction(view, drawer, removalHash)
  })

  it('should, when an edit is in delay and a queued transaction removes the guard, disable the cancel', async () => {
    servePending([delayedGuardRequest(workspace, { readyAt: nowSeconds() + HOUR, expiresAt: nowSeconds() + 7 * DAY })])
    serveQueuedGuardRemoval(workspace)
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, 'Edit', 'In delay')

    expect(await within(drawer).findByText(GUARD_NOTE)).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Cancel edit' })).toBeDisabled()
  })

  it('should, when a queued transaction removes the guard after the queued apply of an edit, let a signer cancel the edit', async () => {
    servePending([queuedApplyOfEdit(workspace)])
    serveQueuedGuardRemoval(workspace, workspace.safe.nonce + 1)
    recordPreviews()
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, 'Edit', 'Apply pending · 1/2')
    await waitFor(() => expect(within(drawer).getByRole('button', { name: 'Cancel edit' })).toBeEnabled())
    await view.user.click(within(drawer).getByRole('button', { name: 'Cancel edit' }))

    expect(await screen.findByTestId('cancel-allowlist-summary', {}, { timeout: 5_000 })).toBeInTheDocument()
  })

  it('should, when a queued transaction removes the guard before the queued apply of an edit, disable the cancel', async () => {
    servePending([queuedApplyOfEdit(workspace, workspace.safe.nonce + 1)])
    serveQueuedGuardRemoval(workspace)
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, 'Edit', 'Apply pending · 1/2')

    expect(await within(drawer).findByText(GUARD_NOTE)).toBeInTheDocument()
    expect(within(drawer).getByRole('button', { name: 'Cancel edit' })).toBeDisabled()
  })

  it('should, when an edit expired with nothing left in the queue, offer Edit and Remove', async () => {
    servePending([expiredEditOf()])
    serveEmptyQueue()
    const view = renderPage(workspace)

    const drawer = await openRowWithStatus(view, undefined, 'Active')

    await waitFor(() => expect(within(drawer).getByRole('button', { name: 'Edit' })).toBeEnabled())
    expect(within(drawer).getByRole('button', { name: 'Remove' })).toBeEnabled()
  })
})
