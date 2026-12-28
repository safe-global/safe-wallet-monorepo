import { faker } from '@faker-js/faker'
import { AbiCoder, Interface } from 'ethers'
import { http, HttpResponse } from 'msw'
import type Safe from '@safe-global/protocol-kit'
import { setBaseUrl } from '@safe-global/store/gateway/cgwClient'
import { Severity, ThreatStatus } from '@safe-global/utils/features/safe-shield/types'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { act, advanceClock, fakerChecksummedAddress, renderOnFakeClock, screen } from '@/tests/test-utils'
import { getMockTx } from '@/tests/mocks/transactions'
import { chainBuilder } from '@/tests/builders/chains'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { connectedWalletBuilder } from '@/tests/builders/wallet'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import * as chainHooks from '@/hooks/useChains'
import * as walletHooks from '@/hooks/wallets/useWallet'
import * as web3ReadOnly from '@/hooks/wallets/web3ReadOnly'
import * as recommendedParams from '@/services/tx/tx-sender/recommendedNonce'
import * as txSender from '@/services/tx/tx-sender/create'
import * as transactionUtils from '@/utils/transactions'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { SafeShieldProvider } from '@/features/safe-shield/public/components/SafeShieldProvider'
import SafeShieldWidget from '@/features/safe-shield/public/components/SafeShieldWidget'
import { ReviewBatch } from '../ReviewBatch'

jest.mock('../DecodedTxs', () => ({ __esModule: true, default: () => null }))
jest.mock('../useMultiSendContract', () => ({ useMultiSendContract: () => ({ multiSendContractAddress: '' }) }))

const SEPOLIA = '11155111'
const POLICY_GUARD = getPolicyGuardAddress(SEPOLIA) ?? ''
const THREAT_TITLE = 'Ownership change'
const GUARD_CHECK_MS = 1_000

const guardRefusal = {
  code: 'CALL_EXCEPTION',
  data: new Interface(['error AccessDenied(address policy)']).encodeErrorResult('AccessDenied', [ZERO_ADDRESS]),
}

const wrapperTx = () =>
  safeTxBuilder()
    .with({
      data: safeTxDataBuilder()
        .with({
          to: fakerChecksummedAddress(),
          value: '0',
          data: '0x8d80ff0a',
          operation: 1,
          nonce: 1,
          safeTxGas: '0',
          baseGas: '0',
          gasPrice: '0',
          gasToken: ZERO_ADDRESS,
          refundReceiver: ZERO_ADDRESS,
        })
        .build(),
    })
    .build()

const serveOwnershipChangeThreat = () =>
  server.use(
    http.post(`${GATEWAY_URL}/v1/chains/:chainId/security/:safeAddress/threat-analysis`, () =>
      HttpResponse.json({
        THREAT: [
          {
            severity: Severity.WARN,
            type: ThreatStatus.OWNERSHIP_CHANGE,
            title: THREAT_TITLE,
            description: 'Verify this change before proceeding.',
          },
        ],
      }),
    ),
  )

const serveUnrelatedChecks = () =>
  server.use(
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () =>
      HttpResponse.json(transactionDetailsBuilder().build()),
    ),
    http.get(`${GATEWAY_URL}/v2/chains/:chainId/delegates`, () =>
      HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
    ),
    http.post('https://ethereum.publicnode.com/', async ({ request }) => {
      const { id } = (await request.json()) as { id: number }
      return HttpResponse.json({ jsonrpc: '2.0', id, result: AbiCoder.defaultAbiCoder().encode(['bool'], [false]) })
    }),
  )

const queuedTx = (nonce: number) => {
  const tx = getMockTx({ nonce })
  return { ...tx, transaction: { ...tx.transaction, id: faker.string.uuid() } }
}

const renderBatchReview = () =>
  renderOnFakeClock(
    <SafeShieldProvider>
      <ReviewBatch params={{ txs: [queuedTx(1), queuedTx(2)] }} />
      <SafeShieldWidget />
    </SafeShieldProvider>,
    {
      initialReduxState: {
        safeInfo: {
          data: extendedSafeInfoBuilder()
            .with({ chainId: SEPOLIA, version: '1.5.0', deployed: true, guard: { value: POLICY_GUARD } })
            .build(),
          loading: false,
          loaded: true,
        },
      },
    },
  )

describe('ReviewBatch on a Safe with a recipient allowlist', () => {
  beforeEach(() => {
    setBaseUrl(GATEWAY_URL)
    serveOwnershipChangeThreat()
    serveUnrelatedChecks()
    const wallet = connectedWalletBuilder().build()
    jest.spyOn(walletHooks, 'useSigner').mockReturnValue(wallet)
    jest
      .spyOn(chainHooks, 'useCurrentChain')
      .mockReturnValue(chainBuilder().with({ chainId: SEPOLIA, features: [], gasPrice: [] }).build())
    jest
      .spyOn(chainHooks, 'useHasFeature')
      .mockImplementation((feature) => feature === FEATURES.POLICY_RECIPIENT_ALLOWLIST)
    jest
      .spyOn(web3ReadOnly, 'useWeb3ReadOnly')
      .mockReturnValue({ call: jest.fn().mockRejectedValue(guardRefusal), getCode: async () => '0x' } as never)
    jest.spyOn(transactionUtils, 'getMultiSendTxs').mockResolvedValue([])
    jest.spyOn(txSender, 'createMultiSendCallOnlyTx').mockResolvedValue(wrapperTx())
    jest.spyOn(recommendedParams, 'fetchRecommendedParams').mockResolvedValue({
      currentNonce: 1,
      recommendedNonce: 1,
      safeTxGas: '0',
    })
    setSafeSDK({} as Safe)
  })

  afterEach(() => {
    act(() => setSafeSDK(undefined))
    jest.restoreAllMocks()
  })

  it('shows the threat analysis when the guard refuses the MultiSend wrapper', async () => {
    renderBatchReview()

    await screen.findByTestId('threat-analysis-group-card', undefined, { timeout: 5_000 })
    await advanceClock(GUARD_CHECK_MS)

    expect(screen.getByTestId('threat-analysis-group-card')).toHaveTextContent(THREAT_TITLE)
  })
})
