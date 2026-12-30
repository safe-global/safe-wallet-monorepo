import { faker } from '@faker-js/faker'
import type { ReactElement } from 'react'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { advanceClock, renderWithUserEvent, screen } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import { ReplaceTxFlow } from '@/components/tx-flow/flows/ReplaceTxFlow'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { safeTxSummaryBuilder } from '@/tests/builders/safeTx'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createRequestConfigurationTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { MOCK_ADDRESSES, MOCK_SAFES, MOCK_VIEWERS } from '../../../../public/utils/policies'
import {
  MOCK_CHANGE_ROOT,
  mockAllowlistCancel,
  mockExpiredRequestAllowlist,
  mockFailedAllowlist,
  mockFullySignedPendingAllowlist,
  mockPendingAllowlist,
  mockPendingAllowlistEdit,
  withChangeRoot,
} from '../../../../public/utils/allowlistPolicies'
import type { PendingAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import { mockConfigurationRoot } from '../../mocks/configurationRoot'
import { useIsWalletProposerOfSafe } from '../../hooks/useIsWalletProposerOfSafe'
import { POLICIES_CLOCK_TICK_MS } from '../../hooks/usePoliciesClock'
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
        policies={[]}
        isUnlisted={isUnlisted}
        requestedConfigurations={requestedConfigurations}
        onClose={onClose}
        {...props}
      />
    </TxModalContext.Provider>,
  )

  return { ...view, setTxFlow, onClose, policy }
}

const txSummary = safeTxSummaryBuilder().build()

beforeEach(() => {
  mockIsSigner = true
  mockIsProposer.mockReset()
  mockLinks.mockReturnValue({ viewer: MOCK_VIEWERS.signer, transactionLink: 'https://app.safe.global/tx', txSummary })
})

describe('PendingAllowlistDetails', () => {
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
      isSetup: true,
    })
  })

  it.each([
    ['edit', mockPendingAllowlist({ operation: 'update' })],
    ['removal', mockPendingAllowlist({ operation: 'remove' })],
    ['cancel of a setup', mockPendingAllowlist({ operation: 'create', step: 'cancel' })],
  ])('should not open the review of a queued %s as a setup', async (_, policy) => {
    const { user, setTxFlow } = renderDetails(false, policy)

    await user.click(screen.getByRole('button', { name: 'Review transaction' }))

    const [[flow]] = setTxFlow.mock.calls as [[ReactElement<Record<string, unknown>>]]
    expect(flow.props.isSetup).toBe(false)
  })

  it('should, when the queued transaction applies the change, open its review without the stored configurations', async () => {
    const { user, setTxFlow } = renderDetails(false, mockPendingAllowlist({ step: 'apply' }))

    await user.click(screen.getByRole('button', { name: 'Review transaction' }))

    const [[flow]] = setTxFlow.mock.calls as [[ReactElement<Record<string, unknown>>]]
    expect(flow.props.requestedConfigurations).toBeUndefined()
  })

  describe.each(['update', 'remove'] as const)('with a queued %s apply that expires in ten seconds', (operation) => {
    const applyAboutToExpire = () =>
      mockPendingAllowlist({
        operation,
        step: 'apply',
        expiresAt: Math.floor(Date.now() / 1_000) + 10,
        proposer: MOCK_ADDRESSES.alice,
      })

    it('should offer its review and no reject, while it has not expired', () => {
      renderDetails(false, applyAboutToExpire())

      expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
      expect(screen.queryByRole('button', { name: 'Reject transaction' })).not.toBeInTheDocument()
    })

    it('should offer its reject in place of its review, once it expires while the drawer is open', async () => {
      renderDetails(false, applyAboutToExpire())

      await advanceClock(POLICIES_CLOCK_TICK_MS)

      expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeEnabled()
      expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
    })

    it('should open the reject flow of the Safe for it, when a signer rejects it after it expired', async () => {
      const apply = applyAboutToExpire()
      const { user, setTxFlow } = renderDetails(false, apply)
      await advanceClock(POLICIES_CLOCK_TICK_MS)

      await user.click(screen.getByRole('button', { name: 'Reject transaction' }))

      const scope = setTxFlow.mock.calls[0][0] as ReactElement<{ initial: unknown; children: ReactElement }>
      expect(scope.props.initial).toEqual({ chainId: apply.safe.chainId, safeAddress: apply.safe.address })
      expect(scope.props.children.type).toBe(ReplaceTxFlow)
      expect(scope.props.children.props).toEqual({
        txNonce: apply.nonce,
        safeTxHash: apply.safeTxHash,
        proposer: apply.proposer,
      })
    })
  })

  it('should offer no rejection for the queued apply of a first setup that expired', () => {
    const apply = mockPendingAllowlist({
      operation: 'create',
      step: 'apply',
      expiresAt: Math.floor(Date.now() / 1_000) - 1,
    })

    renderDetails(false, apply)

    expect(screen.queryByRole('button', { name: 'Reject transaction' })).not.toBeInTheDocument()
  })

  it('should offer no rejection for an expired apply that has left the queue', () => {
    const apply = mockPendingAllowlist({
      operation: 'update',
      step: 'apply',
      expiresAt: Math.floor(Date.now() / 1_000) - 1,
    })

    renderDetails(true, apply)

    expect(screen.queryByRole('button', { name: 'Reject transaction' })).not.toBeInTheDocument()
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
    it('should hand the submit of the page to the cancel that Cancel edit opens', async () => {
      const onTxSubmit = jest.fn()
      const { user, setTxFlow } = renderDetails(false, mockQueuedEditApply(), { onTxSubmit })

      await user.click(screen.getByRole('button', { name: 'Cancel edit' }))

      const flow = setTxFlow.mock.calls[0][0] as ReactElement<{ onSubmit: unknown }>
      expect(flow.type).toBe(CancelAllowlistFlow)
      expect(flow.props.onSubmit).toBe(onTxSubmit)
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

describe('PendingAllowlistDetails of a queued apply with a queued cancel', () => {
  const applyWithCancel = (cancelNonce: number) => {
    const apply = mockPendingAllowlist({ operation: 'update', step: 'apply', root: MOCK_CHANGE_ROOT, nonce: 43 })
    const cancel = mockAllowlistCancel(apply, { nonce: cancelNonce })

    return { apply, cancel, policies: [apply, cancel] }
  }

  it('should say the cancel is queued and offer no second one', () => {
    const { apply, policies } = applyWithCancel(44)

    renderDetails(false, apply, { policies })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(/^A cancel of this edit is queued\.$/)
    expect(screen.queryByRole('button', { name: 'Cancel edit' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
  })

  it('should, when the cancel shares the nonce of the apply, say that only one of the two can be executed', () => {
    const { apply, policies } = applyWithCancel(43)

    renderDetails(false, apply, { policies })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(
      'A cancel of this edit is queued. Only one of the apply and the cancel can be executed.',
    )
  })

  it('should open the row of the cancel, when View cancel is clicked', async () => {
    const onOpenPolicy = jest.fn()
    const { apply, cancel, policies } = applyWithCancel(44)
    const { user } = renderDetails(false, apply, { policies, onOpenPolicy })

    await user.click(screen.getByRole('button', { name: 'View cancel' }))

    expect(onOpenPolicy).toHaveBeenCalledTimes(1)
    expect(onOpenPolicy).toHaveBeenCalledWith(cancel)
  })
})

describe('PendingAllowlistDetails of a queued cancel', () => {
  const cancelOf = (change: Parameters<typeof mockAllowlistCancel>[0], nonce = 44) => {
    const cancel = mockAllowlistCancel(change, { nonce })

    return { cancel, policies: [change, cancel] }
  }

  const expiredCancel = () => cancelOf(withChangeRoot(mockExpiredRequestAllowlist('update')))

  it('should open its review with the change it cancels, the root and the stored rules of that change', async () => {
    const { cancel, policies } = cancelOf(mockQueuedEditApply())
    const { user, setTxFlow } = renderDetails(false, cancel, { policies })

    await user.click(screen.getByRole('button', { name: 'Review transaction' }))

    const [[flow]] = setTxFlow.mock.calls as [[ReactElement<Record<string, unknown>>]]
    expect(flow.type).toBe(ConfirmAllowlistFlow)
    expect(flow.props).toEqual({
      chainId: cancel.safe.chainId,
      safeAddress: cancel.safe.address,
      txSummary,
      cancelled: { change: 'edit', root: MOCK_CHANGE_ROOT, configurations: requestedConfigurations },
      isSetup: false,
    })
  })

  it('should offer no cancel of the cancel', () => {
    const { cancel, policies } = cancelOf(mockQueuedEditApply())

    renderDetails(false, cancel, { policies })

    expect(screen.queryByTestId('cancel-change')).not.toBeInTheDocument()
  })

  it('should, when the apply it stops is queued at its nonce, say that only one of the two can be executed', () => {
    const apply = mockQueuedEditApply()
    const { cancel, policies } = cancelOf(apply, apply.nonce)

    renderDetails(false, cancel, { policies })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(
      /^Only one of the apply and the cancel can be executed\.$/,
    )
  })

  it('should, when the fully signed apply it stops is next in the queue of the Safe, say the apply can still be executed first', async () => {
    const apply = { ...mockQueuedEditApply(), confirmationsSubmitted: 2, confirmationsRequired: 2, nonce: 43 }
    const { cancel, policies } = cancelOf(apply, 44)
    serveSafeNonce(43)

    renderDetails(false, cancel, { policies })

    expect(await screen.findByTestId('cancel-notice')).toHaveTextContent(
      'The apply can still be executed before this cancel has all its signatures.',
    )
  })

  it('should, when the change it stops expired, open the reject flow of the Safe for the cancel itself', async () => {
    const { cancel, policies } = expiredCancel()
    const { user, setTxFlow } = renderDetails(false, cancel, { policies })

    await user.click(screen.getByRole('button', { name: 'Reject transaction' }))

    const scope = setTxFlow.mock.calls[0][0] as ReactElement<{ initial: unknown; children: ReactElement }>
    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(/^The edit expired and can no longer be applied\./)
    expect(scope.type).toBe(SafeScopeProvider)
    expect(scope.props.initial).toEqual({ chainId: cancel.safe.chainId, safeAddress: cancel.safe.address })
    expect(scope.props.children.type).toBe(ReplaceTxFlow)
    expect(scope.props.children.props).toEqual({
      txNonce: cancel.nonce,
      safeTxHash: cancel.safeTxHash,
      proposer: cancel.proposer,
    })
  })

  it('should read whether the wallet is a proposer, so that a proposer who is no signer can reject the cancel', () => {
    mockIsSigner = false
    mockIsProposer.mockReturnValue(true)
    mockLinks.mockReturnValue({ viewer: { address: MOCK_ADDRESSES.bob, isSigner: false, hasSigned: false } })
    const { cancel, policies } = expiredCancel()

    renderDetails(false, cancel, { policies })

    expect(mockIsProposer).toHaveBeenLastCalledWith(cancel.safe, { skip: false })
    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeEnabled()
  })

  it('should offer no reject flow, when the cancel has left the list', () => {
    mockLinks.mockReturnValue({ viewer: MOCK_VIEWERS.signer })
    const { cancel, policies } = expiredCancel()

    renderDetails(true, cancel, { policies })

    expect(screen.queryByRole('button', { name: 'Reject transaction' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('cancel-notice')).not.toBeInTheDocument()
  })
})
