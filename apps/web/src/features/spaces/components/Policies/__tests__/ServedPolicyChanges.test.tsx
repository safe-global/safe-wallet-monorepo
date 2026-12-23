import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type {
  ActivePolicyDto,
  PendingDelayedGuardPoliciesDto,
  PendingTransactionDto,
  PendingPolicyConfigurationDto,
  SpacePoliciesGetPendingPoliciesV1ApiResponse,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { TxModalProvider } from '@/components/tx-flow'
import { GATEWAY_URL } from '@/config/gateway'
import { POLLING_INTERVAL } from '@/config/constants'
import { SET_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'
import useWallet from '@/hooks/wallets/useWallet'
import { TxEvent, txDispatch } from '@/services/tx/txEvents'
import { getStoreInstance, type RootState } from '@/store'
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
  delayedGuardRequest,
  erc20TransferConfiguration,
  pendingConfiguration,
  serveAllowlistRpc,
  serveAllowlistWorkspace,
  signedInState,
  type AllowlistWorkspace,
} from '../mocks/allowlistWorkspace'
import { getPendingTxId } from '../utils/mapPendingPolicies'
import SpacePoliciesPage from '../Page'

jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: jest.fn(),
  useSigner: () => null,
  useWalletContext: () => null,
}))

const PENDING_ENDPOINT = 'spacePoliciesGetPendingPoliciesV1'
const MINUTE = 60
const DAY = 86_400
const nowSeconds = () => Math.floor(Date.now() / 1_000)

type Cgw = { active: ActivePolicyDto[]; pending: SpacePoliciesGetPendingPoliciesV1ApiResponse }

const executedTxIds = new Set<string>()

const servePolicies = (workspace: AllowlistWorkspace, cgw: Cgw) => {
  serveAllowlistWorkspace(workspace)
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/active`, () => HttpResponse.json(cgw.active)),
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/pending`, () => HttpResponse.json(cgw.pending)),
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
  if (dto.enforcement.via !== 'guard') {
    throw new Error('expected a guard policy')
  }
  return {
    ...dto,
    enforcement: { ...dto.enforcement, access: { ...dto.enforcement.access, target: workspace.safe.address.value } },
  }
}

const removalConfigurations = (workspace: AllowlistWorkspace): PendingPolicyConfigurationDto[] => [
  {
    target: workspace.safe.address.value,
    selector: SET_GUARD_SELECTOR,
    operation: 0,
    policy: fakerChecksummedAddress(),
    data: '0x',
    tokenMetadata: null,
  },
]

const queuedRequest = (
  workspace: AllowlistWorkspace,
  root: string,
  transaction: PendingTransactionDto,
  overrides: Partial<PendingDelayedGuardPoliciesDto> = {},
) =>
  delayedGuardRequest(workspace, {
    root,
    status: 'configuration-in-signing',
    readyAt: null,
    expiresAt: null,
    transaction,
    ...overrides,
  })

const requestInDelay = (
  workspace: AllowlistWorkspace,
  root: string,
  overrides: Partial<PendingDelayedGuardPoliciesDto> = {},
) =>
  delayedGuardRequest(workspace, {
    root,
    readyAt: nowSeconds() + MINUTE,
    expiresAt: nowSeconds() + DAY,
    ...overrides,
  })

const queuedApply = (
  workspace: AllowlistWorkspace,
  root: string,
  transaction: PendingTransactionDto,
  overrides: Partial<PendingDelayedGuardPoliciesDto> = {},
) =>
  delayedGuardRequest(workspace, {
    root,
    status: 'application-ready',
    readyAt: nowSeconds() - MINUTE,
    expiresAt: nowSeconds() + DAY,
    transaction,
    ...overrides,
  })

const queuedSetup = (workspace: AllowlistWorkspace, transaction: PendingTransactionDto) => ({
  kind: 'immediate-guard-policies' as const,
  status: 'ready' as const,
  safe: safeOf(workspace),
  guard: workspace.guardAddress,
  configurations: [
    pendingConfiguration(erc20TransferConfiguration(fakerChecksummedAddress(), [fakerChecksummedAddress()])),
  ],
  transaction,
})

const queuedGuardRemoval = (workspace: AllowlistWorkspace, transaction: PendingTransactionDto) => ({
  kind: 'guard-installation' as const,
  status: 'ready' as const,
  safe: safeOf(workspace),
  changes: [
    { kind: 'set-guard' as const, from: workspace.guardAddress, to: null },
    { kind: 'set-module-guard' as const, from: workspace.guardAddress, to: null },
  ],
  transaction,
})

const liveAllowlistOnGuard = (workspace: AllowlistWorkspace): ActivePolicyDto => {
  const contracts = { policyContract: fakerChecksummedAddress(), safePolicyGuard: workspace.guardAddress }
  return {
    ...liveAllowlist(workspace),
    enforcement: {
      via: 'guard',
      guards: { transactionGuard: contracts, moduleGuard: contracts },
      access: { target: fakerChecksummedAddress(), selector: '0xa9059cbb', operation: 'CALL' },
    },
  }
}

const queuedCancel = (workspace: AllowlistWorkspace, root: string, transaction: PendingTransactionDto) => ({
  kind: 'guard-policies-cancellation' as const,
  status: 'ready' as const,
  safe: safeOf(workspace),
  guard: workspace.guardAddress,
  root,
  transaction,
})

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

/** What this browser still knows of its executed transactions after a reload. */
const executedBeforeReload = (
  workspace: AllowlistWorkspace,
  transactions: PendingTransactionDto[],
): Pick<RootState, 'pendingTxs'> => {
  const safe = safeOf(workspace)
  return {
    pendingTxs: Object.fromEntries(
      transactions.map(({ safeTxHash, nonce }) => [
        getPendingTxId({ safe, safeTxHash }),
        { chainId: safe.chainId, safeAddress: safe.address, nonce, status: PendingStatus.INDEXING },
      ]),
    ),
  }
}

/** Holds the active policies back until the page has the pending ones; call the result to let them through. */
const holdActivePolicies = (cgw: Cgw): (() => void) => {
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/active`, async () => {
      await released
      return HttpResponse.json(cgw.active)
    }),
  )
  return release
}

const waitForPendingPolicies = () =>
  waitFor(() => {
    const queries = Object.values(getStoreInstance().getState().api.queries)
    if (!queries.some((query) => query?.endpointName === PENDING_ENDPOINT && query.status === 'fulfilled')) {
      throw new Error('the pending policies are not in yet')
    }
  })

const proposeInThisBrowser = (workspace: AllowlistWorkspace, { safeTxHash, nonce }: PendingTransactionDto) => {
  const safe = safeOf(workspace)
  const txId = getPendingTxId({ safe, safeTxHash })
  act(() => {
    txDispatch(TxEvent.PROPOSED, { txId, nonce, chainId: safe.chainId, safeAddress: safe.address })
  })
}

const renderPage = (workspace: AllowlistWorkspace, state: Partial<RootState> = {}) => {
  window.history.replaceState(null, '', `/spaces/policies?spaceId=${workspace.spaceId}`)
  return renderWithUserEvent(
    <TxModalProvider>
      <SpacePoliciesPage spaceId={workspace.spaceId} />
    </TxModalProvider>,
    { initialReduxState: { ...signedInState(), ...state }, routerProps: { query: { spaceId: workspace.spaceId } } },
  )
}

const executeRequestIntoDelay = async (
  workspace: AllowlistWorkspace,
  cgw: Cgw,
  request: PendingTransactionDto,
  inDelay: Cgw['pending'][number],
) => {
  executeInThisBrowser(workspace, request)
  cgw.pending = [inDelay]
  await advanceClock(POLLING_INTERVAL)
  await screen.findByText('In delay')
}

const statuses = () => screen.queryAllByTestId('policy-cell-status').map((cell) => cell.textContent)

const waitForStatuses = (expected: string[]) => waitFor(() => expect(statuses()).toEqual(expected))

const openRowWithStatus = async ({ user }: ReturnType<typeof renderPage>, status: RegExp) => {
  const row = (await screen.findAllByTestId('table-row')).find((candidate) =>
    status.test(within(candidate).getByTestId('policy-cell-status').textContent ?? ''),
  )
  if (!row) {
    throw new Error(`No row with status ${status}`)
  }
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
          queued: { active: [], pending: [queuedSetup(workspace, tx)] },
          served: { active: [liveAllowlist(workspace)], pending: [] },
          servedStatuses: ['Active'],
        }),
      ],
      [
        'an edit request',
        (tx) => {
          const root = randomRoot()
          const live = liveAllowlist(workspace)
          return {
            queued: { active: [live], pending: [queuedRequest(workspace, root, tx)] },
            served: { active: [live], pending: [requestInDelay(workspace, root)] },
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
            queued: { active: [live], pending: [queuedRequest(workspace, root, tx, { configurations })] },
            served: { active: [live], pending: [requestInDelay(workspace, root, { configurations })] },
            servedStatuses: ['In delay', 'Active'],
          }
        },
      ],
      [
        'the apply of an edit',
        (tx) => ({
          queued: { active: [liveAllowlist(workspace)], pending: [queuedApply(workspace, randomRoot(), tx)] },
          served: { active: [liveAllowlist(workspace)], pending: [] },
          servedStatuses: ['Active'],
        }),
      ],
      [
        'the apply of a removal',
        (tx) => {
          const configurations = removalConfigurations(workspace)
          return {
            queued: {
              active: [liveAllowlist(workspace)],
              pending: [queuedApply(workspace, randomRoot(), tx, { configurations })],
            },
            served: { active: [guardExit(workspace)], pending: [] },
            servedStatuses: ['Pending'],
          }
        },
      ],
      [
        'a guard removal',
        (tx) => ({
          queued: { active: [guardExit(workspace)], pending: [queuedGuardRemoval(workspace, tx)] },
          served: { active: [], pending: [] },
          servedStatuses: [],
        }),
      ],
      [
        'a spending limit change',
        (tx) => ({
          queued: { active: [], pending: [queuedSpendingLimit(workspace, tx, ONE_TENTH_ETH)] },
          served: { active: [spendingLimit(workspace, ONE_TENTH_ETH)], pending: [] },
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

  describe('when the pending policies load before the active ones after a reload', () => {
    const reloadWithPendingFirst = async (cgw: Cgw, executed: PendingTransactionDto[]) => {
      servePolicies(workspace, cgw)
      const releaseActivePolicies = holdActivePolicies(cgw)
      renderPage(workspace, executedBeforeReload(workspace, executed))
      await waitForPendingPolicies()
      releaseActivePolicies()
      await screen.findAllByTestId('table-row')
    }

    it('should show one processing row for an executed request', async () => {
      const request = fullySignedTx(workspace)
      const cgw: Cgw = {
        active: [liveAllowlist(workspace)],
        pending: [queuedRequest(workspace, randomRoot(), request)],
      }

      await reloadWithPendingFirst(cgw, [request])

      expect(statuses()).toEqual(['Processing', 'Active'])
    })

    it('should, once CGW serves the executed request, show it in delay', async () => {
      const root = randomRoot()
      const request = fullySignedTx(workspace)
      const cgw: Cgw = { active: [liveAllowlist(workspace)], pending: [queuedRequest(workspace, root, request)] }
      await reloadWithPendingFirst(cgw, [request])

      cgw.pending = [requestInDelay(workspace, root)]
      await advanceClock(POLLING_INTERVAL)

      await waitForStatuses(['In delay', 'Active'])
    })

    it('should show two processing rows for two executed requests of one Safe', async () => {
      const first = fullySignedTx(workspace)
      const second = fullySignedTx(workspace, first.nonce + 1)
      const cgw: Cgw = {
        active: [],
        pending: [queuedRequest(workspace, randomRoot(), first), queuedRequest(workspace, randomRoot(), second)],
      }

      await reloadWithPendingFirst(cgw, [first, second])

      expect(statuses()).toEqual(['Processing', 'Processing'])
    })
  })

  it('should, when CGW serves an executed removal while the pending policies still list it, show one processing row beside the guard left to remove', async () => {
    const apply = fullySignedTx(workspace)
    const configurations = removalConfigurations(workspace)
    const cgw: Cgw = {
      active: [liveAllowlist(workspace)],
      pending: [queuedApply(workspace, randomRoot(), apply, { configurations })],
    }
    servePolicies(workspace, cgw)
    renderPage(workspace, executedBeforeReload(workspace, [apply]))
    await screen.findByText('Active')

    cgw.active = [guardExit(workspace)]
    await advanceClock(POLLING_INTERVAL)

    await waitForStatuses(['Processing', 'Pending'])
  })

  it('should, when the apply of an executed edit request is queued, show the apply instead of processing', async () => {
    const root = randomRoot()
    const live = liveAllowlist(workspace)
    const request = fullySignedTx(workspace)
    const cgw: Cgw = { active: [live], pending: [queuedRequest(workspace, root, request)] }
    servePolicies(workspace, cgw)
    renderPage(workspace)
    await screen.findByText('Ready to execute')
    await executeRequestIntoDelay(workspace, cgw, request, requestInDelay(workspace, root))

    const apply = fullySignedTx(workspace, request.nonce + 1)
    cgw.pending = [queuedApply(workspace, root, apply)]
    proposeInThisBrowser(workspace, apply)

    await waitForStatuses(['Apply ready to execute', 'Active'])
  })

  it('should, when the apply of an executed removal request is queued, show the apply instead of processing', async () => {
    const root = randomRoot()
    const configurations = removalConfigurations(workspace)
    const live = liveAllowlist(workspace)
    const request = fullySignedTx(workspace)
    const cgw: Cgw = { active: [live], pending: [queuedRequest(workspace, root, request, { configurations })] }
    servePolicies(workspace, cgw)
    renderPage(workspace)
    await screen.findByText('Ready to execute')
    await executeRequestIntoDelay(workspace, cgw, request, requestInDelay(workspace, root, { configurations }))

    const apply = fullySignedTx(workspace, request.nonce + 1)
    cgw.pending = [queuedApply(workspace, root, apply, { configurations })]
    proposeInThisBrowser(workspace, apply)

    await waitForStatuses(['Apply ready to execute', 'Active'])
  })

  it('should, when an edit is applied after its request executed, show only the rules in force once CGW serves them', async () => {
    const root = randomRoot()
    const request = fullySignedTx(workspace)
    const apply = fullySignedTx(workspace, request.nonce + 1)
    const cgw: Cgw = { active: [liveAllowlist(workspace)], pending: [queuedRequest(workspace, root, request)] }
    servePolicies(workspace, cgw)
    renderPage(workspace)
    await screen.findByText('Ready to execute')
    await executeRequestIntoDelay(workspace, cgw, request, requestInDelay(workspace, root))
    cgw.pending = [queuedApply(workspace, root, apply)]
    proposeInThisBrowser(workspace, apply)
    await screen.findByText('Apply ready to execute')
    executeInThisBrowser(workspace, apply)

    cgw.active = [liveAllowlist(workspace)]
    cgw.pending = []
    await advanceClock(POLLING_INTERVAL)

    await waitForStatuses(['Active'])
  })

  it('should, when a spending limit is changed again after its first change was served, show no row as activating', async () => {
    const first = fullySignedTx(workspace)
    const second = fullySignedTx(workspace, first.nonce + 1)
    const cgw: Cgw = { active: [], pending: [queuedSpendingLimit(workspace, first, ONE_TENTH_ETH)] }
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
      const cgw: Cgw = { active: [liveAllowlist(workspace)], pending: [queuedApply(workspace, root, apply)] }
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      const drawer = await openRowWithStatus(view, /^Apply ready to execute$/)
      executeInThisBrowser(workspace, apply)
      await waitFor(() => expect(within(drawer).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing'))

      cgw.active = [liveAllowlist(workspace)]
      cgw.pending = []
      await advanceClock(POLLING_INTERVAL)

      await waitFor(() =>
        expect(within(screen.getByRole('dialog')).getByTestId('allowlist-status-tags')).toHaveTextContent('Active'),
      )
    })

    it('should, when a first setup executes, show the allowlist in force in the panel once CGW serves it', async () => {
      const setup = fullySignedTx(workspace)
      const cgw: Cgw = { active: [], pending: [queuedSetup(workspace, setup)] }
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

    describe('when CGW serves an executed removal while the pending policies still list it', () => {
      const root = randomRoot()

      const executeRemoval = async (cgw: Cgw, apply: PendingTransactionDto) => {
        executeInThisBrowser(workspace, apply)
        await screen.findAllByText('Processing')
        cgw.active = [guardExit(workspace)]
        await advanceClock(POLLING_INTERVAL)
        await waitForStatuses(['Processing', expect.stringMatching(/^Pending/)])
      }

      it('should keep the panel opened on the queued apply on the removal', async () => {
        const configurations = removalConfigurations(workspace)
        const apply = fullySignedTx(workspace)
        const cgw: Cgw = {
          active: [liveAllowlist(workspace)],
          pending: [queuedApply(workspace, root, apply, { configurations })],
        }
        servePolicies(workspace, cgw)
        await openRowWithStatus(renderPage(workspace), /^Apply ready to execute$/)

        await executeRemoval(cgw, apply)

        expect(within(screen.getByRole('dialog')).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing')
      })

      it('should keep the panel opened during the delay on the removal', async () => {
        const configurations = removalConfigurations(workspace)
        const apply = fullySignedTx(workspace)
        const cgw: Cgw = {
          active: [liveAllowlist(workspace)],
          pending: [requestInDelay(workspace, root, { configurations })],
        }
        servePolicies(workspace, cgw)
        await openRowWithStatus(renderPage(workspace), /^In delay$/)
        cgw.pending = [queuedApply(workspace, root, apply, { configurations })]
        proposeInThisBrowser(workspace, apply)
        await waitForStatuses(['Apply ready to execute', 'Active'])

        await executeRemoval(cgw, apply)

        expect(within(screen.getByRole('dialog')).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing')
      })

      it('should, once the pending policies drop the removal, show the guard left to remove in the panel', async () => {
        const configurations = removalConfigurations(workspace)
        const apply = fullySignedTx(workspace)
        const cgw: Cgw = {
          active: [liveAllowlist(workspace)],
          pending: [queuedApply(workspace, root, apply, { configurations })],
        }
        servePolicies(workspace, cgw)
        await openRowWithStatus(renderPage(workspace), /^Apply ready to execute$/)
        await executeRemoval(cgw, apply)

        cgw.pending = []
        await advanceClock(POLLING_INTERVAL)

        await waitForStatuses([expect.stringMatching(/^Pending/)])
        expect(within(screen.getByRole('dialog')).getByTestId('allowlist-status-tags')).toHaveTextContent('Pending')
      })
    })

    it('should, when a guard removal executes, close the panel once CGW serves it', async () => {
      const guardRemoval = fullySignedTx(workspace)
      const cgw: Cgw = { active: [guardExit(workspace)], pending: [queuedGuardRemoval(workspace, guardRemoval)] }
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      const drawer = await openRowWithStatus(view, /^Ready to execute$/)
      executeInThisBrowser(workspace, guardRemoval)
      await waitFor(() => expect(within(drawer).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing'))

      cgw.active = []
      cgw.pending = []
      await advanceClock(POLLING_INTERVAL)

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('should, when a guard removal executes and a new setup of the Safe is queued, open the setup in the panel once CGW serves the removal', async () => {
      const guardRemoval = fullySignedTx(workspace)
      const cgw: Cgw = { active: [guardExit(workspace)], pending: [queuedGuardRemoval(workspace, guardRemoval)] }
      servePolicies(workspace, cgw)
      const view = renderPage(workspace)
      const drawer = await openRowWithStatus(view, /^Ready to execute$/)
      executeInThisBrowser(workspace, guardRemoval)
      await waitFor(() => expect(within(drawer).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing'))

      cgw.active = []
      cgw.pending = [queuedSetup(workspace, fullySignedTx(workspace, guardRemoval.nonce + 1))]
      await advanceClock(POLLING_INTERVAL)

      await waitFor(() =>
        expect(within(screen.getByRole('dialog')).getByTestId('allowlist-status-tags')).toHaveTextContent(
          /^SetupReady to execute$/,
        ),
      )
    })

    it('should, when a spending limit change executes, show the spending limit in force in the panel once CGW serves it', async () => {
      const change = fullySignedTx(workspace)
      const cgw: Cgw = { active: [], pending: [queuedSpendingLimit(workspace, change, ONE_TENTH_ETH)] }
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
      const cgw: Cgw = {
        active: [spendingLimit(workspace, ONE_TENTH_ETH)],
        pending: [queuedSpendingLimitRemoval(workspace, removal)],
      }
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

describe('Policies page after the cancel of an allowlist edit executes', () => {
  let workspace: AllowlistWorkspace

  beforeEach(() => {
    executedTxIds.clear()
    workspace = buildAllowlistWorkspace()
    jest.mocked(useWallet).mockReturnValue(workspace.wallet)
    serveAllowlistRpc(workspace)
  })

  const serveEditInDelayWithQueuedCancel = (cancel: PendingTransactionDto): Cgw => {
    const root = randomRoot()
    const cgw: Cgw = {
      active: [liveAllowlistOnGuard(workspace)],
      pending: [requestInDelay(workspace, root), queuedCancel(workspace, root, cancel)],
    }
    servePolicies(workspace, cgw)
    return cgw
  }

  it('should show the cancel as processing and the edit still in delay until CGW serves the cancel', async () => {
    const cancel = fullySignedTx(workspace)
    serveEditInDelayWithQueuedCancel(cancel)
    renderPage(workspace)
    await waitForStatuses(['Ready to execute', 'In delay', 'Active'])

    executeInThisBrowser(workspace, cancel)

    await waitForStatuses(['Processing', 'In delay', 'Active'])
  })

  it('should, once CGW serves the cancel, show only the rules in force', async () => {
    const cancel = fullySignedTx(workspace)
    const cgw = serveEditInDelayWithQueuedCancel(cancel)
    renderPage(workspace)
    await waitForStatuses(['Ready to execute', 'In delay', 'Active'])
    executeInThisBrowser(workspace, cancel)

    cgw.pending = []
    await advanceClock(POLLING_INTERVAL)

    await waitForStatuses(['Active'])
  })

  it('should, with the panel of the cancel open, close the panel once CGW serves the cancel', async () => {
    const cancel = fullySignedTx(workspace)
    const cgw = serveEditInDelayWithQueuedCancel(cancel)
    const view = renderPage(workspace)
    const drawer = await openRowWithStatus(view, /^Ready to execute$/)
    executeInThisBrowser(workspace, cancel)
    await waitFor(() => expect(within(drawer).getByTestId('allowlist-status-tags')).toHaveTextContent('Processing'))

    cgw.pending = []
    await advanceClock(POLLING_INTERVAL)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
