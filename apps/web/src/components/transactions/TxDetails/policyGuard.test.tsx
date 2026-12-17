import { http, HttpResponse } from 'msw'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType } from '@safe-global/types-kit'
import { Operation, TransactionStatus } from '@safe-global/store/gateway/types'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { Interface } from 'ethers'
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
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as useChainsModule from '@/hooks/useChains'
import { basicTypesActions, multiSendTxDataBuilder, multiSendTxInfo } from '@/tests/builders/dataDecoded'
import { safeTxSummaryBuilder } from '@/tests/builders/safeTx'
import {
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { mockChainId, mockSafeInfo } from '@/tests/mocks/hooks'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, render, renderWithUserEvent, screen, within } from '@/tests/test-utils'
import TxDetails from './index'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useSafeInfo')
jest.mock('@/hooks/useSpendingLimitTokenOptions', () => ({
  __esModule: true,
  default: () => ({ options: [] }),
}))

const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const MULTI_SEND_CALL_ONLY =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const RULES: PolicyConfiguration[] = [fakerChecksummedAddress(), fakerChecksummedAddress()].map((token) => ({
  target: token,
  selector: '0xa9059cbb',
  operation: 0,
  policy: getPolicyEngineAddress(CHAIN_ID, 'ERC20TransferPolicy') ?? '',
  data: encodeErc20TransferPolicyData([fakerChecksummedAddress()]),
}))

const setupBatchData = (): string =>
  new Interface(['function multiSend(bytes transactions)']).encodeFunctionData('multiSend', [
    encodeMultiSendData(
      createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations: RULES }).map((call) => ({
        ...call,
        operation: OperationType.Call,
      })),
    ),
  ])

const serveExecuted = (
  txData: TransactionDetails['txData'],
  txInfo: TransactionDetails['txInfo'] = multiSendTxInfo(3),
) =>
  server.use(
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () =>
      HttpResponse.json(
        transactionDetailsBuilder()
          .with({
            safeAddress: SAFE,
            executedAt: Date.now(),
            txStatus: TransactionStatus.SUCCESS,
            txInfo,
            txData,
            detailedExecutionInfo: multisigExecutionDetailsBuilder().build(),
          })
          .build(),
      ),
    ),
  )

const CONFIGURATIONS_PARAMETER = 'configurations'

const applyConfigurationTx = (): Pick<TransactionDetails, 'txData' | 'txInfo'> => ({
  txInfo: {
    type: 'Custom',
    to: { value: GUARD },
    dataSize: '0',
    value: '0',
    methodName: 'applyConfiguration',
    isCancellation: false,
  },
  txData: transactionDataBuilder()
    .with({
      to: { value: GUARD },
      hexData: createApplyConfigurationTx(GUARD, RULES).data,
      operation: Operation.CALL,
      dataDecoded: {
        method: 'applyConfiguration',
        parameters: [{ name: CONFIGURATIONS_PARAMETER, type: 'tuple[]', value: '[]' }],
      },
    })
    .build(),
})

const executedSummary = () => safeTxSummaryBuilder().with({ txStatus: TransactionStatus.SUCCESS }).build()

describe('TxDetails of a transaction that calls a policy guard', () => {
  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockSafeInfo({ address: { value: SAFE }, chainId: CHAIN_ID })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('lists the rules that an executed setup batch configured immediately, in place of the generic actions list', async () => {
    jest
      .spyOn(useChainsModule, 'useHasFeature')
      .mockImplementation((feature) => feature === FEATURES.POLICY_RECIPIENT_ALLOWLIST)
    serveExecuted(
      multiSendTxDataBuilder()
        .with({ to: { value: MULTI_SEND_CALL_ONLY }, hexData: setupBatchData(), operation: Operation.DELEGATE })
        .build(),
    )

    const { user } = renderWithUserEvent(<TxDetails txSummary={executedSummary()} />)
    const rules = await screen.findByTestId('tx-policy-guard-rules')
    await user.click(await within(rules).findByTestId('expande-all-btn'))

    expect(within(rules).getAllByTestId('allowlist-rule')).toHaveLength(RULES.length)
    expect(screen.getAllByTestId('all-actions')).toHaveLength(1)
  }, 15_000)

  it('keeps the generic actions list for the same batch while the chain has the allowlist flag off', async () => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(false)
    serveExecuted(
      multiSendTxDataBuilder()
        .with({ to: { value: MULTI_SEND_CALL_ONLY }, hexData: setupBatchData(), operation: Operation.DELEGATE })
        .build(),
    )

    render(<TxDetails txSummary={executedSummary()} />)

    expect(await screen.findByTestId('all-actions')).toBeInTheDocument()
    expect(screen.queryByTestId('tx-policy-guard-rules')).not.toBeInTheDocument()
  }, 15_000)

  it('keeps the generic actions list for a batch that calls no policy guard', async () => {
    jest
      .spyOn(useChainsModule, 'useHasFeature')
      .mockImplementation((feature) => feature === FEATURES.POLICY_RECIPIENT_ALLOWLIST)
    serveExecuted(multiSendTxDataBuilder(basicTypesActions()).build())

    render(<TxDetails txSummary={executedSummary()} />)

    expect(await screen.findByTestId('all-actions')).toBeInTheDocument()
    expect(screen.queryByTestId('tx-policy-guard-rules')).not.toBeInTheDocument()
  }, 15_000)

  it('shows the rules of an executed applyConfiguration call at once, without its raw parameters above them', async () => {
    jest
      .spyOn(useChainsModule, 'useHasFeature')
      .mockImplementation((feature) => feature === FEATURES.POLICY_RECIPIENT_ALLOWLIST)
    const { txData, txInfo } = applyConfigurationTx()
    serveExecuted(txData, txInfo)

    render(<TxDetails txSummary={executedSummary()} />)
    const rules = await screen.findByTestId('tx-policy-guard-rules')

    expect(await within(rules).findAllByTestId('allowlist-rule')).toHaveLength(RULES.length)
    expect(screen.queryByText(CONFIGURATIONS_PARAMETER)).not.toBeInTheDocument()
  }, 15_000)

  it('keeps the raw parameters of an applyConfiguration call while the chain has the allowlist flag off', async () => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(false)
    const { txData, txInfo } = applyConfigurationTx()
    serveExecuted(txData, txInfo)

    render(<TxDetails txSummary={executedSummary()} />)

    expect(await screen.findByText(CONFIGURATIONS_PARAMETER)).toBeVisible()
    expect(screen.queryByTestId('tx-policy-guard-rules')).not.toBeInTheDocument()
  }, 15_000)
})
