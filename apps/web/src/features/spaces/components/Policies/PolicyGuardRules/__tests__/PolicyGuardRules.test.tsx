import type { ReactElement } from 'react'
import { multiSendBatchOf } from '@/tests/builders/multiSend'
import { faker } from '@faker-js/faker'
import { delay, http, HttpResponse } from 'msw'
import { type MetaTransactionData } from '@safe-global/types-kit'
import { GATEWAY_URL } from '@/config/gateway'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { encodeErc20TransferPolicyData } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createApplyConfigurationTx,
  createFirstSetupTxs,
  createRequestConfigurationTx,
  createRequestConfigurationTxs,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as delayRead from '@/features/policy-guard/public/hooks/usePolicyGuardDelayRead'
import { mockChainId, mockHasFeature, mockSafeInfo } from '@/tests/mocks/hooks'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import { firstSetupCalls } from '../../mocks/firstSetupCalls'
import PolicyGuardRules, { type PolicyGuardRulesProps } from '../index'
import RequestedConfigurations from '../RequestedConfigurations'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useSafeInfo')
jest.mock('@/hooks/useChains')
jest.mock('@/hooks/useSpendingLimitTokenOptions', () => ({
  __esModule: true,
  default: () => ({ options: [] }),
}))

const SPACE_ID = faker.string.uuid()
const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const SIGNED_IN = Date.now() + 60_000

const ruleFor = (recipient: string): PolicyConfiguration => ({
  target: fakerChecksummedAddress(),
  selector: '0xa9059cbb',
  operation: 0,
  policy: getPolicyEngineAddress(CHAIN_ID, 'ERC20TransferPolicy') ?? '',
  data: encodeErc20TransferPolicyData([recipient]),
})

const STORED = [ruleFor(fakerChecksummedAddress()), ruleFor(fakerChecksummedAddress())]
const STORED_ROOT = getConfigurationRoot(STORED)

const requestOf = (root: string): MetaTransactionData => createRequestConfigurationTx(GUARD, root)

const respondForRoot = (root: string, status: number, body?: object) => {
  const requests = { count: 0 }
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/chains/${CHAIN_ID}/safes/${SAFE}/policies/requests/${root}`, () => {
      requests.count += 1
      return HttpResponse.json(body ?? null, { status })
    }),
  )
  return requests
}

type RenderOptions = {
  query?: Record<string, string>
  isExecuted?: boolean
  Component?: (props: PolicyGuardRulesProps) => ReactElement | null
}

const renderRules = (
  transaction: MetaTransactionData,
  { query = { spaceId: SPACE_ID }, isExecuted, Component = PolicyGuardRules }: RenderOptions = {},
) =>
  render(<Component transaction={transaction} isExecuted={isExecuted} />, {
    routerProps: { query },
    initialReduxState: {
      auth: {
        sessionExpiresAt: SIGNED_IN,
        landingSpaceHint: null,
        isStoreHydrated: true,
        cfSafeSynced: false,
        isOidcLoginPending: false,
        isSessionCheckPending: false,
      },
    },
  })

describe('PolicyGuardRules', () => {
  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockSafeInfo({ address: { value: SAFE } })
    mockHasFeature(true)
  })

  describe('when the transaction is a first setup', () => {
    const firstSetup = multiSendBatchOf(
      CHAIN_ID,
      firstSetupCalls({ chainId: CHAIN_ID, safeAddress: SAFE, guardAddress: GUARD }),
    )

    beforeEach(() => {
      jest.spyOn(delayRead, 'usePolicyGuardDelayRead').mockImplementation((_, guard) => ({
        delaySeconds: guard === GUARD ? 86_400 : undefined,
        isError: false,
        refetch: jest.fn(),
      }))
    })

    afterEach(() => jest.restoreAllMocks())

    it('says how long later changes wait while it is queued', () => {
      renderRules(firstSetup)

      expect(screen.getByTestId('allowlist-setup-delay')).toHaveTextContent('waits 1 day before it can be applied')
    })

    it('does not say how long later changes wait once it is executed', () => {
      renderRules(firstSetup, { isExecuted: true })

      expect(screen.queryByTestId('allowlist-setup-delay')).not.toBeInTheDocument()
    })
  })

  it('lists every stored rule when the transaction requests their root from a known guard', async () => {
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRules(requestOf(STORED_ROOT))
    fireEvent.click(await screen.findByTestId('action-item'))

    expect(await screen.findAllByTestId('allowlist-rule')).toHaveLength(STORED.length)
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('lists the stored rules under the request when the batch first withdraws the root it requests', async () => {
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRules(multiSendBatchOf(CHAIN_ID, createRequestConfigurationTxs(GUARD, [STORED_ROOT], [STORED_ROOT])))
    const [, request] = await screen.findAllByTestId('action-item')
    fireEvent.click(request)

    expect(await screen.findAllByTestId('allowlist-rule')).toHaveLength(STORED.length)
  })

  it('warns that the rules cannot be shown when CGW stores none for the requested root', async () => {
    respondForRoot(STORED_ROOT, 404, { message: 'Not found' })

    renderRules(requestOf(STORED_ROOT))

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toHaveTextContent(
      "The rules of this transaction can't be shown",
    )
    fireEvent.click(screen.getByTestId('action-item'))
    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })

  it.each([
    ['answers with a server error', () => HttpResponse.json({ message: 'Unavailable' }, { status: 503 })],
    ['cannot be reached', () => HttpResponse.error()],
    [
      'answers with rules that are not configurations',
      () => HttpResponse.json({ root: STORED_ROOT, configurations: [{ target: 'not an address' }] }),
    ],
  ])('lists the action and warns that the rules cannot be shown when CGW %s', async (_, respond) => {
    server.use(
      http.get(
        `${GATEWAY_URL}/v1/spaces/${SPACE_ID}/chains/${CHAIN_ID}/safes/${SAFE}/policies/requests/${STORED_ROOT}`,
        respond,
      ),
    )

    renderRules(requestOf(STORED_ROOT))

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
    expect(screen.getByTestId('action-item')).toBeInTheDocument()
  })

  it('lists the action without rules or a warning while CGW has not answered', async () => {
    server.use(
      http.get(
        `${GATEWAY_URL}/v1/spaces/${SPACE_ID}/chains/${CHAIN_ID}/safes/${SAFE}/policies/requests/${STORED_ROOT}`,
        async () => {
          await delay('infinite')
          return HttpResponse.json(null)
        },
      ),
    )

    renderRules(requestOf(STORED_ROOT))
    fireEvent.click(await screen.findByTestId('action-item'))

    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('lists the actions without a warning when the transaction is executed and CGW stores no rules for its root', async () => {
    respondForRoot(STORED_ROOT, 404, { message: 'Not found' })

    renderRules(requestOf(STORED_ROOT), { isExecuted: true })

    expect(await screen.findByTestId('action-item')).toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('warns that the rules cannot be shown, and asks CGW nothing, when the URL names no Workspace', async () => {
    const requests = respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRules(requestOf(STORED_ROOT), { query: {} })

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
    expect(requests.count).toBe(0)
  })

  it('lists the stored rules of each request when the batch requests two roots', async () => {
    const other = [ruleFor(fakerChecksummedAddress())]
    const otherRoot = getConfigurationRoot(other)
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })
    respondForRoot(otherRoot, 200, { root: otherRoot, configurations: other })

    renderRules(multiSendBatchOf(CHAIN_ID, createRequestConfigurationTxs(GUARD, [STORED_ROOT, otherRoot])))
    const actions = await screen.findAllByTestId('action-item')
    actions.forEach((action) => fireEvent.click(action))

    await waitFor(() => expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(STORED.length + other.length))
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('lists the stored rules of one request and warns once when CGW stores none for the other root', async () => {
    const otherRoot = getConfigurationRoot([ruleFor(fakerChecksummedAddress())])
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })
    respondForRoot(otherRoot, 404, { message: 'Not found' })

    renderRules(multiSendBatchOf(CHAIN_ID, createRequestConfigurationTxs(GUARD, [STORED_ROOT, otherRoot])))
    const actions = await screen.findAllByTestId('action-item')
    actions.forEach((action) => fireEvent.click(action))

    await waitFor(() => expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(STORED.length))
    expect(await screen.findAllByTestId('allowlist-configuration-unavailable')).toHaveLength(1)
  })

  it('warns that the rules cannot be shown and lists none when the rules from CGW do not hash to the requested root', async () => {
    const requestedRoot = getConfigurationRoot([ruleFor(fakerChecksummedAddress())])
    respondForRoot(requestedRoot, 200, { root: requestedRoot, configurations: STORED })

    renderRules(requestOf(requestedRoot))

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('action-item'))
    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })

  it('lists the rules from the calldata, without a warning, when the transaction is a first setup', () => {
    const setup = createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations: STORED })

    renderRules(multiSendBatchOf(CHAIN_ID, setup))
    fireEvent.click(screen.getAllByTestId('action-item')[0])

    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(STORED.length)
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('renders nothing when the transaction calls no known guard', () => {
    const request = createRequestConfigurationTx(fakerChecksummedAddress(), STORED_ROOT)

    const { container } = renderRules(request)

    expect(container).toBeEmptyDOMElement()
  })
})

describe('RequestedConfigurations', () => {
  const transfer: MetaTransactionData = { to: fakerChecksummedAddress(), value: '0', data: '0x' }
  const mixedBatch = multiSendBatchOf(CHAIN_ID, [requestOf(STORED_ROOT), transfer])
  const renderRequested = (transaction: MetaTransactionData, options: RenderOptions = {}) =>
    renderRules(transaction, { ...options, Component: RequestedConfigurations })

  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockSafeInfo({ address: { value: SAFE } })
    mockHasFeature(true)
  })

  it('warns when a batch that also does something else requests configurations CGW has not stored', async () => {
    respondForRoot(STORED_ROOT, 404, { message: 'Not found' })

    renderRequested(mixedBatch)

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
  })

  it('warns when CGW stores configurations of another root', async () => {
    const other = [ruleFor(fakerChecksummedAddress())]
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: other })

    renderRequested(mixedBatch)

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
  })

  it('shows the stored configurations, without a warning, when CGW stores the requested ones', async () => {
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRequested(mixedBatch)

    expect(await screen.findByTestId('policy-configurations-review')).toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('looks up every request, showing the stored configurations of one and warning for the other', async () => {
    const missingRoot = getConfigurationRoot([ruleFor(fakerChecksummedAddress())])
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })
    respondForRoot(missingRoot, 404, { message: 'Not found' })

    renderRequested(multiSendBatchOf(CHAIN_ID, [requestOf(STORED_ROOT), requestOf(missingRoot), transfer]))

    expect(await screen.findByTestId('policy-configurations-review')).toBeInTheDocument()
    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
  })

  it('shows the stored configurations of an executed transaction', async () => {
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRequested(mixedBatch, { isExecuted: true })

    expect(await screen.findByTestId('policy-configurations-review')).toBeInTheDocument()
  })

  it('shows the configurations of an apply in a batch that also does something else, without a warning or asking CGW', async () => {
    const requests = respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRequested(multiSendBatchOf(CHAIN_ID, [createApplyConfigurationTx(GUARD, STORED), transfer]))

    expect(await screen.findAllByTestId('allowlist-recipient')).toHaveLength(STORED.length)
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
    expect(requests.count).toBe(0)
  })

  it('shows the configurations of both an apply and a stored request in one batch', async () => {
    const applied = [ruleFor(fakerChecksummedAddress())]
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRequested(
      multiSendBatchOf(CHAIN_ID, [createApplyConfigurationTx(GUARD, applied), requestOf(STORED_ROOT), transfer]),
    )

    // The request waits for CGW, the apply doesn't
    await waitFor(() => expect(screen.getAllByTestId('policy-configurations-review')).toHaveLength(2))
  })

  it('renders nothing for an apply to a guard that is not known', () => {
    const { container } = renderRequested(
      multiSendBatchOf(CHAIN_ID, [createApplyConfigurationTx(fakerChecksummedAddress(), STORED), transfer]),
    )

    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing, and asks CGW nothing, for a batch without a request', () => {
    const requests = respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    const { container } = renderRequested(multiSendBatchOf(CHAIN_ID, [transfer, transfer]))

    expect(container).toBeEmptyDOMElement()
    expect(requests.count).toBe(0)
  })
})
