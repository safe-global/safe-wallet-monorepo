import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData, type SafeTransaction } from '@safe-global/types-kit'
import { Interface } from 'ethers'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { GATEWAY_URL } from '@/config/gateway'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { encodeErc20TransferPolicyData } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createFirstSetupTxs,
  createRequestConfigurationTx,
  createRequestConfigurationTxs,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { mockChainId, mockHasFeature, mockSafeInfo } from '@/tests/mocks/hooks'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, fireEvent, render, screen } from '@/tests/test-utils'
import QueuedPolicyRules from '../index'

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
const MULTI_SEND =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''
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

const safeTxOf = (call: MetaTransactionData): SafeTransaction =>
  safeTxBuilder()
    .with({
      data: safeTxDataBuilder()
        .with({ to: call.to, value: '0', data: call.data, operation: call.operation ?? OperationType.Call })
        .build(),
    })
    .build()

const batchOf = (calls: MetaTransactionData[]): SafeTransaction =>
  safeTxOf({
    to: MULTI_SEND,
    value: '0',
    data: new Interface(['function multiSend(bytes transactions)']).encodeFunctionData('multiSend', [
      encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
    ]),
    operation: OperationType.DelegateCall,
  })

const requestOf = (root: string): SafeTransaction => safeTxOf(createRequestConfigurationTx(GUARD, root))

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

const renderRules = (safeTx: SafeTransaction, query: Record<string, string> = { spaceId: SPACE_ID }) =>
  render(
    <SafeTxContext.Provider value={{ safeTx } as unknown as SafeTxContextParams}>
      <QueuedPolicyRules />
    </SafeTxContext.Provider>,
    {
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
    },
  )

describe('QueuedPolicyRules', () => {
  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockSafeInfo({ address: { value: SAFE } })
    mockHasFeature(true)
  })

  it('lists every stored rule when the queued transaction requests their root from a known guard', async () => {
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRules(requestOf(STORED_ROOT))
    fireEvent.click(await screen.findByTestId('action-item'))

    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(STORED.length)
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('lists the stored rules under the request when the batch first withdraws the root it requests', async () => {
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRules(batchOf(createRequestConfigurationTxs(GUARD, [STORED_ROOT], [STORED_ROOT])))
    const [, request] = await screen.findAllByTestId('action-item')
    fireEvent.click(request)

    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(STORED.length)
  })

  it('shows a placeholder and no actions while CGW has not answered', () => {
    respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRules(requestOf(STORED_ROOT))

    expect(screen.getByTestId('queued-policy-rules-loading')).toBeInTheDocument()
    expect(screen.queryByTestId('action-item')).not.toBeInTheDocument()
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

  it('warns that the rules cannot be shown, and asks CGW nothing, when the URL names no Workspace', async () => {
    const requests = respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRules(requestOf(STORED_ROOT), {})

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
    expect(requests.count).toBe(0)
  })

  it('warns that the rules cannot be shown, and asks CGW nothing, when the transaction requests two roots', async () => {
    const otherRoot = getConfigurationRoot([ruleFor(fakerChecksummedAddress())])
    const requests = respondForRoot(STORED_ROOT, 200, { root: STORED_ROOT, configurations: STORED })

    renderRules(batchOf(createRequestConfigurationTxs(GUARD, [STORED_ROOT, otherRoot])))

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
    expect(requests.count).toBe(0)
  })

  it('warns of a mismatch and lists no rules when the rules from CGW do not hash to the requested root', async () => {
    const requestedRoot = getConfigurationRoot([ruleFor(fakerChecksummedAddress())])
    respondForRoot(requestedRoot, 200, { root: requestedRoot, configurations: STORED })

    renderRules(requestOf(requestedRoot))

    expect(await screen.findByTestId('allowlist-configuration-mismatch')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('action-item'))
    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('lists the rules from the calldata, without a warning, when the queued transaction is a first setup', () => {
    const setup = createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations: STORED })

    renderRules(batchOf(setup))
    fireEvent.click(screen.getAllByTestId('action-item')[0])

    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(STORED.length)
    expect(screen.queryByTestId('allowlist-configuration-unavailable')).not.toBeInTheDocument()
  })

  it('renders nothing when the queued transaction calls no known guard', () => {
    const request = createRequestConfigurationTx(fakerChecksummedAddress(), STORED_ROOT)

    const { container } = renderRules(safeTxOf(request))

    expect(container).toBeEmptyDOMElement()
  })
})
