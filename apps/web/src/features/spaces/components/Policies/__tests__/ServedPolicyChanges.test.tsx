import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type {
  ActivePolicyDto,
  PendingTransactionDto,
  PolicyConfigurationDto,
  SpacePoliciesGetPendingPoliciesV1ApiResponse,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { ConfigurationRequestDto } from '@/store/api/gateway/spacePolicies'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { TxModalProvider } from '@/components/tx-flow'
import { GATEWAY_URL } from '@/config/gateway'
import { POLLING_INTERVAL } from '@/config/constants'
import { SET_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'
import useWallet from '@/hooks/wallets/useWallet'
import { TxEvent, txDispatch } from '@/services/tx/txEvents'
import { getStoreInstance } from '@/store'
import { PendingStatus, setPendingTx } from '@/store/pendingTxsSlice'
import { server } from '@/tests/server'
import {
  multisigConfirmationBuilder,
  multisigExecutionDetailsBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import {
  act,
  advanceClock,
  fakerChecksummedAddress,
  renderWithUserEvent,
  screen,
  waitFor,
  within,
} from '@/tests/test-utils'
import { mockErc20TransferDto, mockGuardExitDto, mockSpendingLimitDto } from '../mocks/activePolicies'
import { mockEthMetadata, mockPendingDto, PENDING_MOCK_DELEGATE } from '../mocks/pendingPolicies'
import {
  buildAllowlistWorkspace,
  configurationRequestOn,
  erc20TransferConfiguration,
  serveAllowlistRpc,
  serveAllowlistWorkspace,
  signedInState,
  withQueuedApply,
  type AllowlistWorkspace,
} from '../mocks/allowlistWorkspace'
import { mockExecutedTransaction, mockLinkedTransaction } from '../mocks/configurationRequests'
import { getPendingTxId } from '../utils/mapPendingPolicies'
import SpacePoliciesPage from '../Page'

jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: jest.fn(),
  useSigner: () => null,
  useWalletContext: () => null,
}))

const MINUTE = 60
const DAY = 86_400
const nowSeconds = () => Math.floor(Date.now() / 1_000)

type Cgw = {
  active: ActivePolicyDto[]
  pending: SpacePoliciesGetPendingPoliciesV1ApiResponse
  requests: ConfigurationRequestDto[]
}

const cgwState = (state: Partial<Cgw>): Cgw => ({ active: [], pending: [], requests: [], ...state })

const executedTxIds = new Set<string>()

const servePolicies = (workspace: AllowlistWorkspace, cgw: Cgw) => {
  serveAllowlistWorkspace(workspace)
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/active`, () => HttpResponse.json(cgw.active)),
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/pending`, () => HttpResponse.json(cgw.pending)),
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/requests`, () => HttpResponse.json(cgw.requests)),
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, ({ params }) =>
      HttpResponse.json(
        transactionDetailsBuilder()
          .with({
            txId: String(params.id),
            txStatus: executedTxIds.has(String(params.id)) ? 'SUCCESS' : 'AWAITING_EXECUTION',
            detailedExecutionInfo: multisigExecutionDetailsBuilder()
              .with({
                confirmations: Array.from({ length: workspace.safe.threshold }, () =>
                  multisigConfirmationBuilder().build(),
                ),
              })
              .build(),
          })
          .build(),
      ),
    ),
  )
}

const safeOf = ({ safe }: AllowlistWorkspace) => ({ chainId: safe.chainId, address: safe.address.value })

const fullySignedTx = ({ safe }: AllowlistWorkspace, nonce = safe.nonce): PendingTransactionDto => ({
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  nonce,
  confirmations: safe.threshold,
  confirmationsRequired: safe.threshold,
  proposedAt: nowSeconds(),
  proposer: null,
})

const randomRoot = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })

const liveAllowlist = (workspace: AllowlistWorkspace): ActivePolicyDto =>
  mockErc20TransferDto({
    safe: safeOf(workspace),
    data: {
      tokenAddress: fakerChecksummedAddress(),
      recipients: [{ account: fakerChecksummedAddress(), permission: 'ALWAYS' }],
    },
  })

const guardExit = (workspace: AllowlistWorkspace): ActivePolicyDto => {
  const dto = mockGuardExitDto({ safe: safeOf(workspace) })
  if (dto.enforcement.via !== 'guard') throw new Error('expected a guard policy')
  return {
    ...dto,
    enforcement: { ...dto.enforcement, access: { ...dto.enforcement.access, target: workspace.safe.address.value } },
  }
}

const removalConfigurations = (workspace: AllowlistWorkspace): PolicyConfigurationDto[] => [
  {
    target: workspace.safe.address.value,
    selector: SET_GUARD_SELECTOR,
    operation: 0,
    policy: fakerChecksummedAddress(),
    data: '0x',
  },
]

const linked = ({ safeTxHash, nonce, confirmations, confirmationsRequired }: PendingTransactionDto) =>
  mockLinkedTransaction({ safeTxHash, nonce, confirmations, confirmationsRequired })

const queuedRequest = (
  workspace: AllowlistWorkspace,
  root: string,
  transaction: PendingTransactionDto,
  overrides: Partial<ConfigurationRequestDto> = {},
) =>
  configurationRequestOn(workspace, {
    root,
    status: 'queued',
    guard: null,
    requestedAt: null,
    readyAt: null,
    expiresAt: null,
    transactions: { request: linked(transaction), apply: [], cancel: [], guardRemoval: [] },
    ...overrides,
  })

const requestInDelay = (
  workspace: AllowlistWorkspace,
  root: string,
  { safeTxHash }: PendingTransactionDto,
  overrides: Partial<ConfigurationRequestDto> = {},
) =>
  configurationRequestOn(workspace, {
    root,
    safeTxHash,
    readyAt: nowSeconds() + MINUTE,
    expiresAt: nowSeconds() + DAY,
    ...overrides,
  })

const queuedApply = (
  workspace: AllowlistWorkspace,
  root: string,
  transaction: PendingTransactionDto,
  overrides: Partial<ConfigurationRequestDto> = {},
) =>
  configurationRequestOn(workspace, {
    root,
    readyAt: nowSeconds() - MINUTE,
    expiresAt: nowSeconds() + DAY,
    ...withQueuedApply(linked(transaction)),
    ...overrides,
  })

const queuedSetup = (workspace: AllowlistWorkspace, transaction: PendingTransactionDto) => ({
  kind: 'immediate-guard-policies' as const,
  status: 'ready' as const,
  safe: safeOf(workspace),
  guard: workspace.guardAddress,
  configurations: [erc20TransferConfiguration(fakerChecksummedAddress(), [fakerChecksummedAddress()])],
  transaction,
})

/** The applied removal of the allowlist, whose guard removal `transaction` CGW links to it while it is queued. */
const queuedGuardRemoval = (workspace: AllowlistWorkspace, transaction: PendingTransactionDto) =>
  configurationRequestOn(workspace, {
    kind: 'removal',
    status: 'guard-removal-pending',
    configurations: removalConfigurations(workspace),
    readyAt: nowSeconds() - DAY,
    transactions: {
      request: mockExecutedTransaction(),
      apply: [mockExecutedTransaction()],
      cancel: [],
      guardRemoval: [linked(transaction)],
    },
  })

const guardRemoved = (removal: ConfigurationRequestDto): ConfigurationRequestDto => ({ ...removal, status: 'removed' })

const ONE_TENTH_ETH = '100000000000000000'
const ONE_ETH = '1000000000000000000'
const { module: ALLOWANCE_MODULE } = mockPendingDto().data

const queuedSpendingLimit = (
  workspace: AllowlistWorkspace,
  { safeTxHash, nonce }: PendingTransactionDto,
  amount: string,
) =>
  mockPendingDto({
    safe: safeOf(workspace),
    safeTxHash,
    nonce,
    confirmations: workspace.safe.threshold,
    confirmationsRequired: workspace.safe.threshold,
    data: {
      module: ALLOWANCE_MODULE,
      changes: [
        { kind: 'add-delegate', delegate: PENDING_MOCK_DELEGATE },
        {
          kind: 'set-allowance',
          delegate: PENDING_MOCK_DELEGATE,
          token: ZERO_ADDRESS,
          tokenMetadata: mockEthMetadata(),
          amount,
          resetPeriodMinutes: 0,
        },
      ],
    },
  })

const queuedSpendingLimitRemoval = (workspace: AllowlistWorkspace, { safeTxHash, nonce }: PendingTransactionDto) =>
  mockPendingDto({
    safe: safeOf(workspace),
    safeTxHash,
    nonce,
    confirmations: workspace.safe.threshold,
    confirmationsRequired: workspace.safe.threshold,
    data: {
      module: ALLOWANCE_MODULE,
      changes: [
        {
          kind: 'delete-allowance',
          delegate: PENDING_MOCK_DELEGATE,
          token: ZERO_ADDRESS,
          tokenMetadata: mockEthMetadata(),
        },
        { kind: 'remove-delegate', delegate: PENDING_MOCK_DELEGATE, removeAllowances: true },
      ],
    },
  })

const spendingLimit = (workspace: AllowlistWorkspace, amount: string) =>
  mockSpendingLimitDto({
    safe: safeOf(workspace),
    data: {
      module: ALLOWANCE_MODULE,
      spenders: [
        {
          spender: PENDING_MOCK_DELEGATE,
          isActive: true,
          allowances: [
            {
              tokenAddress: ZERO_ADDRESS,
              tokenMetadata: mockEthMetadata(),
              amount,
              spent: '0',
              resetPeriodMinutes: 0,
              resetsAtMinute: 0,
              resetBoundaryIsExact: true,
              isDelegateActive: true,
              createdAt: nowSeconds(),
              updatedAt: nowSeconds(),
            },
          ],
        },
      ],
    },
  })

const executeInThisBrowser = (workspace: AllowlistWorkspace, { safeTxHash, nonce }: PendingTransactionDto) => {
  const safe = safeOf(workspace)
  const txId = getPendingTxId({ safe, safeTxHash })
  executedTxIds.add(txId)
  act(() => {
    getStoreInstance().dispatch(
      setPendingTx({ txId, chainId: safe.chainId, safeAddress: safe.address, nonce, status: PendingStatus.INDEXING }),
    )
    txDispatch(TxEvent.PROCESSED, { txId, nonce, chainId: safe.chainId, safeAddress: safe.address })
  })
}

const proposeInThisBrowser = (workspace: AllowlistWorkspace, { safeTxHash, nonce }: PendingTransactionDto) => {
  const safe = safeOf(workspace)
  const txId = getPendingTxId({ safe, safeTxHash })
  act(() => {
    txDispatch(TxEvent.PROPOSED, { txId, nonce, chainId: safe.chainId, safeAddress: safe.address })
  })
}

const renderPage = (workspace: AllowlistWorkspace) => {
  window.history.replaceState(null, '', `/spaces/policies?spaceId=${workspace.spaceId}`)
  return renderWithUserEvent(
    <TxModalProvider>
      <SpacePoliciesPage spaceId={workspace.spaceId} />
    </TxModalProvider>,
    { initialReduxState: signedInState(), routerProps: { query: { spaceId: workspace.spaceId } } },
  )
}

const executeRequestIntoDelay = async (
  workspace: AllowlistWorkspace,
  cgw: Cgw,
  request: PendingTransactionDto,
  inDelay: ConfigurationRequestDto,
) => {
  executeInThisBrowser(workspace, request)
  cgw.requests = [inDelay]
  await advanceClock(POLLING_INTERVAL)
  await screen.findByText('In delay')
}

const statuses = () => screen.queryAllByTestId('policy-cell-status').map((cell) => cell.textContent)

const waitForStatuses = (expected: string[]) => waitFor(() => expect(statuses()).toEqual(expected))

const openRowWithStatus = async ({ user }: ReturnType<typeof renderPage>, status: RegExp) => {
  const row = (await screen.findAllByTestId('table-row')).find((candidate) =>
    status.test(within(candidate).getByTestId('policy-cell-status').textContent ?? ''),
  )
  if (!row) throw new Error(`No row with status ${status}`)
  await user.click(within(row).getByTestId('policy-open-button'))
  return screen.findByRole('dialog')
}

describe('Policies page after a policy transaction executes', () => {
  let workspace: AllowlistWorkspace

  beforeEach(() => {
    executedTxIds.clear()
    workspace = buildAllowlistWorkspace()
    jest.mocked(useWallet).mockReturnValue(workspace.wallet)
    serveAllowlistRpc(workspace)
  })

  describe('when CGW serves the change on the next fetch', () => {
    type Case = { queued: Cgw; served: Cgw; servedStatuses: string[] }

    it.each<[string, (tx: PendingTransactionDto) => Case]>([
      [
        'a first setup',
        (tx) => ({
          queued: cgwState({ pending: [queuedSetup(workspace, tx)] }),
          served: cgwState({ active: [liveAllowlist(workspace)] }),
          servedStatuses: ['Active'],
        }),
      ],
      [
        'an edit request',
        (tx) => {
          const root = randomRoot()
          const live = liveAllowlist(workspace)
          return {
            queued: cgwState({ active: [live], requests: [queuedRequest(workspace, root, tx)] }),
            served: cgwState({ active: [live], requests: [requestInDelay(workspace, root, tx)] }),
            servedStatuses: ['In delay', 'Active'],
          }
        },
      ],
      [
        'a removal request',
        (tx) => {
          const root = randomRoot()
          const live = liveAllowlist(workspace)
          const configurations = removalConfigurations(workspace)
          return {
            queued: cgwState({ active: [live], requests: [queuedRequest(workspace, root, tx, { configurations })] }),
            served: cgwState({ active: [live], requests: [requestInDelay(workspace, root, tx, { configurations })] }),
            servedStatuses: ['In delay', 'Active'],
          }
        },
      ],
      [
        'the apply of an edit',
        (tx) => ({
          queued: cgwState({
            active: [liveAllowlist(workspace)],
            requests: [queuedApply(workspace, randomRoot(), tx)],
          }),
          served: cgwState({ active: [liveAllowlist(workspace)] }),
          servedStatuses: ['Active'],
        }),
      ],
      [
        'the apply of a removal',
        (tx) => {
          const removal = queuedApply(workspace, randomRoot(), tx, {
            kind: 'removal',
            configurations: removalConfigurations(workspace),
          })
          return {
            queued: cgwState({ active: [liveAllowlist(workspace)], requests: [removal] }),
            served: cgwState({ active: [guardExit(workspace)], requests: [{ ...removal, status: 'guard-removal' }] }),
            servedStatuses: ['Pending'],
          }
        },
      ],
      [
        'a guard removal',
        (tx) => {
          const removal = queuedGuardRemoval(workspace, tx)
          return {
            queued: cgwState({ active: [guardExit(workspace)], requests: [removal] }),
            served: cgwState({ requests: [guardRemoved(removal)] }),
            servedStatuses: ['Removed'],
          }
        },
      ],
      [
        'a spending limit change',
        (tx) => ({
          queued: cgwState({ pending: [queuedSpendingLimit(workspace, tx, ONE_TENTH_ETH)] }),
          served: cgwState({ active: [spendingLimit(workspace, ONE_TENTH_ETH)] }),
          servedStatuses: ['Active'],
        }),
      ],
    ])(
      'should, when %s executed in this browser, show the served state within the polling interval',
      async (_, build) => {
        const tx = fullySignedTx(workspace)
        const { queued, served, servedStatuses } = build(tx)
        const cgw: Cgw = { ...queued }
        servePolicies(workspace, cgw)
        renderPage(workspace)
        await screen.findAllByTestId('table-row')
        executeInThisBrowser(workspace, tx)
        await waitFor(() => expect(statuses()).toContainEqual(expect.stringMatching(/^(Processing|Activating)$/)))

        Object.assign(cgw, served)
        await advanceClock(POLLING_INTERVAL)

        await waitForStatuses(servedStatuses)
      },
    )
  })

  it('should, when the apply of an executed edit request is queued, show the apply instead of processing', async () => {
    const root = randomRoot()
    const live = liveAllowlist(workspace)
    const request = fullySignedTx(workspace)
    const cgw = cgwState({ active: [live], requests: [queuedRequest(workspace, root, request)] })
    servePolicies(workspace, cgw)
    renderPage(workspace)
    await screen.findByText('Ready to execute')
    await executeRequestIntoDelay(workspace, cgw, request, requestInDelay(workspace, root, request))

    const apply = fullySignedTx(workspace, request.nonce + 1)
    cgw.requests = [queuedApply(workspace, root, apply, { safeTxHash: request.safeTxHash })]
    proposeInThisBrowser(workspace, apply)

    await waitForStatuses(['Apply ready to execute', 'Active'])
  })

  it('should, when the apply of an executed removal request is queued, show the apply instead of processing', async () => {
    const root = randomRoot()
    const configurations = removalConfigurations(workspace)
    const live = liveAllowlist(workspace)
    const request = fullySignedTx(workspace)
    const cgw = cgwState({ active: [live], requests: [queuedRequest(workspace, root, request, { configurations })] })
    servePolicies(workspace, cgw)
    renderPage(workspace)
    await screen.findByText('Ready to execute')
    await executeRequestIntoDelay(workspace, cgw, request, requestInDelay(workspace, root, request, { configurations }))

    const apply = fullySignedTx(workspace, request.nonce + 1)
    cgw.requests = [queuedApply(workspace, root, apply, { safeTxHash: request.safeTxHash, configurations })]
    proposeInThisBrowser(workspace, apply)

    await waitForStatuses(['Apply ready to execute', 'Active'])
  })

  it('should, when an edit is applied after its request executed, show only the rules in force once CGW serves them', async () => {
    const root = randomRoot()
    const request = fullySignedTx(workspace)
    const apply = fullySignedTx(workspace, request.nonce + 1)
    const cgw = cgwState({ active: [liveAllowlist(workspace)], requests: [queuedRequest(workspace, root, request)] })
    servePolicies(workspace, cgw)
    renderPage(workspace)
    await screen.findByText('Ready to execute')
    await executeRequestIntoDelay(workspace, cgw, request, requestInDelay(workspace, root, request))
    cgw.requests = [queuedApply(workspace, root, apply, { safeTxHash: request.safeTxHash })]
    proposeInThisBrowser(workspace, apply)
    await screen.findByText('Apply ready to execute')
    executeInThisBrowser(workspace, apply)

    cgw.active = [liveAllowlist(workspace)]
    cgw.requests = []
    await advanceClock(POLLING_INTERVAL)

    await waitForStatuses(['Active'])
  })

  it('should, when a spending limit is changed again after its first change was served, show no row as activating', async () => {
    const first = fullySignedTx(workspace)
    const second = fullySignedTx(workspace, first.nonce + 1)
    const cgw = cgwState({ pending: [queuedSpendingLimit(workspace, first, ONE_TENTH_ETH)] })
    servePolicies(workspace, cgw)
    renderPage(workspace)
    await screen.findAllByTestId('table-row')
    executeInThisBrowser(workspace, first)
    cgw.active = [spendingLimit(workspace, ONE_TENTH_ETH)]
    cgw.pending = []
    await advanceClock(POLLING_INTERVAL)
    await screen.findByText('Active')
    cgw.pending = [queuedSpendingLimit(workspace, second, ONE_ETH)]
    proposeInThisBrowser(workspace, second)
    await waitFor(() => expect(statuses()).toHaveLength(2))
    executeInThisBrowser(workspace, second)

    cgw.active = [spendingLimit(workspace, ONE_ETH)]
    cgw.pending = []
    await advanceClock(POLLING_INTERVAL)

    await waitForStatuses(['Active'])
  })

  describe('with the panel of the change open', () => {
    it('should, when the apply of an edit executes, show the rules in force in the panel once CGW serves them', async () => {
      const root = randomRoot()
      const apply = fullySignedTx(workspace)
      const cgw = cgwState({ active: [liveAllowlist(workspace)], requests: [queuedApply(workspace, root, apply)] })
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      const drawer = await openRowWithStatus(view, /^Apply ready to execute$/)
      executeInThisBrowser(workspace, apply)
      await waitFor(() => expect(within(drawer).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing'))

      cgw.active = [liveAllowlist(workspace)]
      cgw.requests = []
      await advanceClock(POLLING_INTERVAL)

      await waitFor(() =>
        expect(within(screen.getByRole('dialog')).getByTestId('allowlist-status-tags')).toHaveTextContent('Active'),
      )
    })

    it('should, when a first setup executes, show the allowlist in force in the panel once CGW serves it', async () => {
      const setup = fullySignedTx(workspace)
      const cgw = cgwState({ pending: [queuedSetup(workspace, setup)] })
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      const drawer = await openRowWithStatus(view, /^Ready to execute$/)
      executeInThisBrowser(workspace, setup)
      await waitFor(() => expect(within(drawer).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing'))

      cgw.active = [liveAllowlist(workspace)]
      cgw.pending = []
      await advanceClock(POLLING_INTERVAL)

      await waitFor(() =>
        expect(within(screen.getByRole('dialog')).getByTestId('allowlist-status-tags')).toHaveTextContent('Active'),
      )
    })

    it('should, when a guard removal executes, show the removal as removed in the panel once CGW serves it', async () => {
      const guardRemoval = fullySignedTx(workspace)
      const removal = queuedGuardRemoval(workspace, guardRemoval)
      const cgw = cgwState({ active: [guardExit(workspace)], requests: [removal] })
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      const drawer = await openRowWithStatus(view, /^Ready to execute$/)
      executeInThisBrowser(workspace, guardRemoval)
      await waitFor(() => expect(within(drawer).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing'))

      cgw.active = []
      cgw.requests = [guardRemoved(removal)]
      await advanceClock(POLLING_INTERVAL)

      await waitFor(() =>
        expect(within(screen.getByRole('dialog')).getByTestId('allowlist-status-tags')).toHaveTextContent(
          /^RemovalRemoved$/,
        ),
      )
    })

    it('should, when a guard removal executes and a new setup of the Safe is queued, list the setup beside the removed allowlist once CGW serves the removal', async () => {
      const guardRemoval = fullySignedTx(workspace)
      const removal = queuedGuardRemoval(workspace, guardRemoval)
      const cgw = cgwState({ active: [guardExit(workspace)], requests: [removal] })
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      await openRowWithStatus(view, /^Ready to execute$/)
      executeInThisBrowser(workspace, guardRemoval)

      cgw.active = []
      cgw.requests = [guardRemoved(removal)]
      cgw.pending = [queuedSetup(workspace, fullySignedTx(workspace, guardRemoval.nonce + 1))]
      await advanceClock(POLLING_INTERVAL)

      await waitForStatuses(['Ready to execute', 'Removed'])
    })

    it('should, when a spending limit change executes, show the spending limit in force in the panel once CGW serves it', async () => {
      const change = fullySignedTx(workspace)
      const cgw = cgwState({ pending: [queuedSpendingLimit(workspace, change, ONE_TENTH_ETH)] })
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      const drawer = await openRowWithStatus(view, /^Pending/)
      executeInThisBrowser(workspace, change)
      await within(drawer).findByTestId('policy-status-activating')

      cgw.active = [spendingLimit(workspace, ONE_TENTH_ETH)]
      cgw.pending = []
      await advanceClock(POLLING_INTERVAL)

      expect(await within(screen.getByRole('dialog')).findByTestId('policy-status-active')).toBeInTheDocument()
    })

    it('should, when a spending limit removal executes, close the panel once CGW serves it', async () => {
      const removal = fullySignedTx(workspace)
      const cgw = cgwState({
        active: [spendingLimit(workspace, ONE_TENTH_ETH)],
        pending: [queuedSpendingLimitRemoval(workspace, removal)],
      })
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      const drawer = await openRowWithStatus(view, /^Pending/)
      executeInThisBrowser(workspace, removal)
      await within(drawer).findByTestId('policy-status-activating')

      cgw.active = []
      cgw.pending = []
      await advanceClock(POLLING_INTERVAL)

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })
  })
})
