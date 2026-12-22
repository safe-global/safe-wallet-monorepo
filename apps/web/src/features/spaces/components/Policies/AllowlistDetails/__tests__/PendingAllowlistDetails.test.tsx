import { faker } from '@faker-js/faker'
import type { ReactElement } from 'react'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { renderWithUserEvent, screen } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { safeTxSummaryBuilder } from '@/tests/builders/safeTx'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createRequestConfigurationTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { MOCK_ADDRESSES, MOCK_SAFES, MOCK_VIEWERS } from '../../../../public/utils/policies'
import {
  mockFailedAllowlist,
  mockFullySignedPendingAllowlist,
  mockPendingAllowlist,
  mockPendingAllowlistEdit,
} from '../../../../public/utils/allowlistPolicies'
import type { PendingAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import { mockConfigurationRoot } from '../../mocks/configurationRoot'
import { useIsWalletProposerOfSafe } from '../../hooks/useIsWalletProposerOfSafe'
import { usePendingTransactionLinks } from '../../hooks/usePendingTransactionLinks'
import CancelAllowlistFlow from '../../CancelAllowlistFlow'
import ConfirmAllowlistFlow from '../../ConfirmAllowlistFlow'
import PendingAllowlistDetails, { type PendingAllowlistDetailsProps } from '../PendingAllowlistDetails'

let mockIsSigner = true

jest.mock('../../hooks/usePendingTransactionLinks', () => ({
  usePendingTransactionLinks: jest.fn(),
}))
jest.mock('../../hooks/usePolicyDetailsBase', () => ({
  usePolicyDetailsBase: (_: unknown, addresses: string[]) => ({
    viewer: { isSigner: mockIsSigner },
    safe: { address: '0x8675B754342754A30A2AeF474D114d8460bca19b', name: 'Payroll' },
    names: Object.fromEntries(addresses.map((address) => [address, `Book ${address.slice(-4)}`])),
    onConnectWallet: jest.fn(),
  }),
}))
jest.mock('../../hooks/useIsWalletProposerOfSafe', () => ({
  useIsWalletProposerOfSafe: jest.fn(),
}))
jest.mock('@/components/common/ChainIndicator', () => {
  const Mock = () => <img alt="chain" />
  Mock.displayName = 'ChainIndicator'
  return { __esModule: true, default: Mock }
})

const mockLinks = usePendingTransactionLinks as jest.MockedFunction<typeof usePendingTransactionLinks>
const mockIsProposer = jest.mocked(useIsWalletProposerOfSafe)

const mockQueuedEditApply = (): PendingAllowlistPolicy =>
  mockPendingAllowlist({
    operation: 'update',
    step: 'apply',
    root: mockConfigurationRoot(),
  })

const requestedConfigurations: PolicyConfiguration[] = [
  {
    target: faker.finance.ethereumAddress(),
    selector: '0xa9059cbb',
    operation: 0,
    policy: faker.finance.ethereumAddress(),
    data: '0x',
  },
]

const serveSafeNonce = (currentNonce: number) =>
  server.use(
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/nonces`, () =>
      HttpResponse.json({ currentNonce, recommendedNonce: currentNonce + 1 }),
    ),
  )

const renderDetails = (
  isUnlisted = false,
  policy: PendingAllowlistPolicy = mockPendingAllowlist(),
  props: Partial<PendingAllowlistDetailsProps> = {},
) => {
  const setTxFlow = jest.fn()
  const onClose = jest.fn()
  const view = renderWithUserEvent(
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
      <PendingAllowlistDetails
        policy={policy}
        isUnlisted={isUnlisted}
        requestedConfigurations={requestedConfigurations}
        onClose={onClose}
        {...props}
      />
    </TxModalContext.Provider>,
  )

  return { ...view, setTxFlow, onClose, policy }
}

describe('PendingAllowlistDetails', () => {
  const txSummary = safeTxSummaryBuilder().build()

  beforeEach(() => {
    mockIsSigner = true
    mockIsProposer.mockReturnValue(undefined)
    mockLinks.mockReturnValue({ viewer: MOCK_VIEWERS.signer, transactionLink: 'https://app.safe.global/tx', txSummary })
  })

  it('should open the queued transaction on its review step, when Review transaction is clicked', async () => {
    const { user, setTxFlow, policy } = renderDetails(false, mockPendingAllowlist({ step: 'request' }))

    await user.click(screen.getByRole('button', { name: 'Review transaction' }))

    const [[flow]] = setTxFlow.mock.calls as [[ReactElement<Record<string, unknown>>]]
    expect(flow.type).toBe(ConfirmAllowlistFlow)
    expect(flow.props).toEqual({
      chainId: policy.safe.chainId,
      safeAddress: policy.safe.address,
      txSummary,
      requestedConfigurations,
    })
  })

  it('should, when the queued transaction applies the change, open its review without the stored configurations', async () => {
    const { user, setTxFlow } = renderDetails(false, mockPendingAllowlist({ step: 'apply' }))

    await user.click(screen.getByRole('button', { name: 'Review transaction' }))

    const [[flow]] = setTxFlow.mock.calls as [[ReactElement<Record<string, unknown>>]]
    expect(flow.props.requestedConfigurations).toBeUndefined()
  })

  it("should, when the stored rules don't hash to the root the queued request asks for, warn the signer", async () => {
    const otherRoot = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const request = createRequestConfigurationTx(getPolicyGuardAddress(MOCK_SAFES.payroll.chainId) ?? '', otherRoot)
    const details = transactionDetailsBuilder()
      .with({
        txData: transactionDataBuilder()
          .with({ to: { value: request.to }, hexData: request.data })
          .build(),
      })
      .build()
    server.use(http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () => HttpResponse.json(details)))

    renderDetails(false, mockPendingAllowlist({ step: 'request' }))

    expect(await screen.findByTestId('allowlist-configuration-mismatch')).toHaveTextContent(
      "Don't sign it, and contact support.",
    )
  })

  it('should show the address book name of a recipient a pending edit removes', () => {
    renderDetails(false, mockPendingAllowlistEdit())

    const removed = screen.getAllByTestId('allowlist-recipient')[3]
    expect(removed).toHaveTextContent(`Book ${MOCK_ADDRESSES.unresolved.slice(-4)}`)
    expect(removed).toHaveTextContent('Removed')
  })

  it('should keep Review transaction disabled, when the queued transaction has not loaded yet', () => {
    mockLinks.mockReturnValue({ viewer: MOCK_VIEWERS.signer, transactionLink: 'https://app.safe.global/tx' })
    renderDetails()

    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
  })

  it('should, when a fully signed transaction waits for a lower nonce, tell to execute those first and disable Review transaction', async () => {
    const policy = mockFullySignedPendingAllowlist()
    serveSafeNonce(policy.nonce - faker.number.int({ min: 1, max: 5 }))

    renderDetails(false, policy)

    expect(
      await screen.findByText('First execute the transactions with a lower nonce in the queue of Payroll.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
  })

  it("should, when the Safe's nonce fails to load for a fully signed transaction, disable Review transaction and say to reload", async () => {
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/nonces`, () =>
        HttpResponse.json(null, { status: 500 }),
      ),
    )

    renderDetails(false, mockFullySignedPendingAllowlist())

    expect(await screen.findByText("Couldn't check the Safe's queue. Reload to try again.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
  })

  it("should, while the Safe's nonce loads for a fully signed transaction, say the queue is being checked", () => {
    serveSafeNonce(faker.number.int({ min: 1, max: 5 }))

    renderDetails(false, mockFullySignedPendingAllowlist())

    expect(screen.getByRole('status')).toHaveTextContent("Checking the Safe's queue…")
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
  })

  it("should, while the row is listed, show the row's status rather than one read from its transaction", () => {
    mockLinks.mockReturnValue({
      viewer: MOCK_VIEWERS.signer,
      txSummary,
      confirmationsSubmitted: 2,
      outcome: 'executed',
    })

    renderDetails(false, mockPendingAllowlist({ confirmationsSubmitted: 1, confirmationsRequired: 2 }))

    expect(screen.getByTestId('allowlist-status-tags')).toHaveTextContent('Pending · 1/2')
  })

  it('should, when the row has left the list and its transaction executed, show it as processing', () => {
    mockLinks.mockReturnValue({ viewer: MOCK_VIEWERS.signer, txSummary, outcome: 'executed' })

    renderDetails(true)

    expect(screen.getByTestId('policy-status-processing')).toHaveTextContent('Processing')
    expect(screen.getByText('The transaction was executed.')).toBeInTheDocument()
  })

  it('should, when the row has left the list because its transaction was deleted, show it as failed and say why', () => {
    mockLinks.mockReturnValue({ viewer: MOCK_VIEWERS.signer, outcome: 'deleted' })

    renderDetails(true)

    expect(screen.getByTestId('policy-status-failed')).toHaveTextContent('Failed')
    expect(screen.getByRole('alert')).toHaveTextContent('The transaction was deleted.')
  })

  it('should, when a failed row was replaced by another transaction, say so', () => {
    mockLinks.mockReturnValue({ viewer: MOCK_VIEWERS.signer, outcome: 'replaced' })

    renderDetails(false, mockFailedAllowlist())

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Another transaction used this nonce, so this one can no longer be executed.',
    )
  })

  describe('cancelling a queued apply', () => {
    it('should, when the cancel is submitted, close the panel', async () => {
      const { user, setTxFlow, onClose } = renderDetails(false, mockQueuedEditApply())
      await user.click(screen.getByRole('button', { name: 'Cancel edit' }))
      const flow = setTxFlow.mock.calls[0][0] as ReactElement<{ onSubmit: () => void }>

      flow.props.onSubmit()

      expect(flow.type).toBe(CancelAllowlistFlow)
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('should let a proposer who is no signer start the cancel', () => {
      mockIsSigner = false
      mockIsProposer.mockReturnValue(true)
      mockLinks.mockReturnValue({ viewer: { address: MOCK_ADDRESSES.bob, isSigner: false, hasSigned: false } })

      renderDetails(false, mockQueuedEditApply())

      expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeEnabled()
    })

    it("should, when the Workspace's plan locks the allowlist, disable the cancel and ask for the upgrade", () => {
      renderDetails(false, mockQueuedEditApply(), { isLocked: true })

      expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeDisabled()
      expect(screen.getByText('Upgrade to Business to cancel the edit.')).toBeInTheDocument()
    })

    it('should offer no cancel, when the row has left the list', () => {
      mockLinks.mockReturnValue({ viewer: MOCK_VIEWERS.signer })

      renderDetails(true, mockQueuedEditApply())

      expect(screen.queryByRole('button', { name: 'Cancel edit' })).not.toBeInTheDocument()
    })
  })
})
