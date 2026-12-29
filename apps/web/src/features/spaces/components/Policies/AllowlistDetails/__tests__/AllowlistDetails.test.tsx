import type { ReactElement } from 'react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderWithUserEvent, screen, waitFor } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import { usePolicyGuard, type UsePolicyGuardResult } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import { ReplaceTxFlow } from '@/components/tx-flow/flows/ReplaceTxFlow'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import {
  POLICY_GUARD,
  asAllowlistChangeRow,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockExpiredPendingAllowlist,
  mockExpiredRequestAllowlist,
  mockPendingAllowlist,
  mockPendingAllowlistUpdate,
  mockReadyToApplyAllowlist,
  withChangeRoot,
} from '../../../../public/utils/allowlistPolicies'
import { mockActiveSpendingLimit } from '../../../../public/utils/policies'
import type { QueuedTransaction } from '../../AllowlistDrawer/AllowlistDrawer'
import type { RelatedTransactions } from '../../AllowlistDrawer/relatedTransactions'
import type { GuardRemovalCheck } from '../../AllowlistDrawer/resolveState'
import CancelAllowlistFlow from '../../CancelAllowlistFlow'
import EditRecipientAllowlistFlow from '../../RecipientAllowlistFlow/EditFlow'
import RemoveGuardFlow from '../../RemoveGuardFlow'
import RemoveAllowlistFlow from '../../RemoveAllowlistFlow'
import { toAllowlistRules } from '../../RecipientAllowlistFlow/utils/allowlistEdit'
import { useQueuedApplyOfExpiredChange } from '../hooks/useQueuedApplyOfExpiredChange'
import AllowlistDetails, { type AllowlistDetailsProps } from '..'

type MockDrawerProps = {
  onEdit?: () => void
  onRemove?: () => void
  onRemoveGuard?: () => void
  onCancel?: () => void
  onOpenPolicy?: (policy: NonNullable<RelatedTransactions['cancel']>) => void
  onReject?: () => void
  onDiscard?: () => void
  isChangeInProgress?: boolean
  queuedTransaction?: QueuedTransaction
  related?: RelatedTransactions
  guardRemovalCheck?: GuardRemovalCheck
}

const mockDrawer = jest.fn()

jest.mock('../hooks/useAllowlistDetails', () => ({ useAllowlistDetails: () => ({}) }))
jest.mock('@/features/policy-guard/public/hooks/usePolicyGuard', () => ({ usePolicyGuard: jest.fn() }))
jest.mock('../hooks/useQueuedApplyOfExpiredChange', () => ({ useQueuedApplyOfExpiredChange: jest.fn() }))
jest.mock('../../CancelAllowlistFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RecipientAllowlistFlow/EditFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RemoveGuardFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RemoveAllowlistFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../AllowlistDrawer/AllowlistDrawer', () => ({
  __esModule: true,
  default: (props: MockDrawerProps) => {
    mockDrawer(props)
    const {
      onEdit,
      onRemove,
      onRemoveGuard,
      onCancel,
      onOpenPolicy,
      onReject,
      onDiscard,
      isChangeInProgress,
      queuedTransaction,
      related,
    } = props
    const cancel = related?.cancel

    return (
      <>
        <button type="button" onClick={onEdit} disabled={isChangeInProgress || !!queuedTransaction}>
          Edit
        </button>
        <button type="button" onClick={onRemove}>
          Remove
        </button>
        <button type="button" onClick={onRemoveGuard}>
          Remove guard
        </button>
        <button type="button" onClick={onCancel} disabled={!onCancel}>
          Cancel edit
        </button>
        <button type="button" onClick={() => cancel && onOpenPolicy?.(cancel)} disabled={!cancel || !onOpenPolicy}>
          View cancel
        </button>
        <button type="button" onClick={onReject} disabled={!onReject}>
          Reject transaction
        </button>
        <button type="button" onClick={onDiscard} disabled={!onDiscard}>
          Discard
        </button>
      </>
    )
  },
}))

const mockQueuedApply = jest.mocked(useQueuedApplyOfExpiredChange)
const mockUsePolicyGuard = jest.mocked(usePolicyGuard)

const guardRead = (state: UsePolicyGuardResult['state']) =>
  mockUsePolicyGuard.mockReturnValue({ state, isLoading: false, isRetrying: false, refetch: jest.fn() })

const renderDetails = (props: Pick<AllowlistDetailsProps, 'policy'> & Partial<AllowlistDetailsProps>) => {
  const setTxFlow = jest.fn()
  const view = renderWithUserEvent(
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
      <AllowlistDetails policies={[]} onClose={jest.fn()} {...props} />
    </TxModalContext.Provider>,
  )

  return { ...view, setTxFlow }
}

const queuedApply = () => ({
  nonce: faker.number.int({ min: 1, max: 500 }),
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  proposer: fakerChecksummedAddress(),
})

const drawerRelated = (): RelatedTransactions | undefined => mockDrawer.mock.lastCall?.[0].related

beforeEach(() => {
  mockDrawer.mockClear()
  mockQueuedApply.mockReset()
  guardRead({ status: 'none' })
})

describe('AllowlistDetails', () => {
  it('should open the edit flow for the allowlist, when Edit is clicked', async () => {
    const policy = mockActiveAllowlist()
    const { user, setTxFlow } = renderDetails({ policy })

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    const flow = setTxFlow.mock.calls[0][0] as ReactElement<{ policy: unknown }>
    expect(flow.type).toBe(EditRecipientAllowlistFlow)
    expect(flow.props.policy).toBe(policy)
  })

  it('should, when Remove is clicked on an allowlist the guard enforces, open the removal with its guard and rules', async () => {
    const guardAddress = fakerChecksummedAddress()
    const policy = { ...mockActiveAllowlist(), enforcement: { via: 'guard', guardAddress } } as const
    const { user, setTxFlow } = renderDetails({ policy })

    await user.click(screen.getByRole('button', { name: 'Remove' }))

    const flow = setTxFlow.mock.calls[0][0] as ReactElement
    expect(flow.type).toBe(RemoveAllowlistFlow)
    expect(flow.props).toEqual({
      chainId: policy.safe.chainId,
      safeAddress: policy.safe.address,
      guardAddress,
      rules: toAllowlistRules(policy.data.entries),
    })
  })

  it('should, when Cancel edit is clicked, open the cancel with the root of the edit', async () => {
    const pending = mockAllowlistChangePending()
    if (!pending.scheduledChange) {
      throw new Error('The pending allowlist has no scheduled change')
    }
    const root = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const policy = { ...pending, scheduledChange: { ...pending.scheduledChange, root } }
    const { user, setTxFlow } = renderDetails({ policy })

    await user.click(screen.getByRole('button', { name: 'Cancel edit' }))

    const flow = setTxFlow.mock.calls[0][0] as ReactElement<{ root: string }>
    expect(flow.type).toBe(CancelAllowlistFlow)
    expect(flow.props.root).toBe(root)
  })

  it('should, when Remove guard is clicked on an applied removal, open the guard removal for its Safe alone', async () => {
    const policy = mockAllowlistAwaitingGuardRemoval()
    const { user, setTxFlow } = renderDetails({ policy })

    await user.click(screen.getByRole('button', { name: 'Remove guard' }))

    const flow = setTxFlow.mock.calls[0][0] as ReactElement
    expect(flow.type).toBe(RemoveGuardFlow)
    expect(flow.props).toEqual({ chainId: policy.safe.chainId, safeAddress: policy.safe.address })
  })

  it('should, when a slot of the Safe holds a guard that is not the policy guard, tell the panel that the guard removal would remove it too', () => {
    guardRead({ status: 'unknown', foreignGuards: [{ slot: 'transaction', address: fakerChecksummedAddress() }] })

    renderDetails({ policy: mockAllowlistAwaitingGuardRemoval() })

    expect(mockDrawer.mock.lastCall?.[0].guardRemovalCheck).toBe('other-transaction-guard')
  })

  it('should, when the guard slots of the Safe hold no other guard, let the panel offer the guard removal', () => {
    guardRead({ status: 'known', guardAddress: POLICY_GUARD })

    renderDetails({ policy: mockAllowlistAwaitingGuardRemoval() })

    expect(mockDrawer.mock.lastCall?.[0].guardRemovalCheck).toBe('ok')
  })

  it.each([
    ['Edit', mockActiveAllowlist()],
    ['Remove', mockActiveAllowlist()],
    ['Remove guard', mockAllowlistAwaitingGuardRemoval()],
    ['Cancel edit', withChangeRoot(mockAllowlistChangePending())],
  ])('should hand the submit of the page to the flow that %s opens', async (button, policy) => {
    const onTxSubmit = jest.fn()
    const { user, setTxFlow } = renderDetails({ policy, onTxSubmit })

    await user.click(screen.getByRole('button', { name: button }))

    const flow = setTxFlow.mock.calls[0][0] as ReactElement<{ onSubmit: unknown }>
    expect(flow.props.onSubmit).toBe(onTxSubmit)
  })
})

describe('AllowlistDetails beside the row of a change', () => {
  const IN_FORCE = mockActiveAllowlist()
  const READY_CHANGE = asAllowlistChangeRow(IN_FORCE, withChangeRoot(mockReadyToApplyAllowlist('update')))
  const EXPIRED_EDIT = asAllowlistChangeRow(IN_FORCE, withChangeRoot(mockExpiredRequestAllowlist('update')))
  const EXPIRED_REMOVAL = asAllowlistChangeRow(IN_FORCE, withChangeRoot(mockExpiredRequestAllowlist('remove')))

  it.each([
    ['a queued change', [{ ...mockPendingAllowlistUpdate(), safe: IN_FORCE.safe }]],
    ['a change that waits out the delay', [asAllowlistChangeRow(IN_FORCE, mockAllowlistChangePending())]],
    ['a change with a queued cancel', [READY_CHANGE, mockAllowlistCancel(READY_CHANGE)]],
    ['a queued cancel whose change has left the table', [mockAllowlistCancel(READY_CHANGE)]],
    ['an expired removal with a queued cancel', [EXPIRED_REMOVAL, mockAllowlistCancel(EXPIRED_REMOVAL)]],
  ])('should, when %s is listed beside the rules in force, keep them from being edited', (_, rowsBeside) => {
    renderDetails({ policy: IN_FORCE, policies: [IN_FORCE, ...rowsBeside] })

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
  })

  it.each([
    ['only other policies of the Safe are', [{ ...mockActiveSpendingLimit(), safe: IN_FORCE.safe }]],
    ['an expired edit is', [EXPIRED_EDIT]],
    ['an expired removal is', [EXPIRED_REMOVAL]],
  ])('should, when %s listed beside the rules in force, let them be edited', (_, rowsBeside) => {
    renderDetails({ policy: IN_FORCE, policies: [IN_FORCE, ...rowsBeside] })

    expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled()
  })

  it.each([
    ['a request', mockPendingAllowlist({ operation: 'update', step: 'request' }), false],
    ['an apply', mockPendingAllowlist({ operation: 'update', step: 'apply' }), false],
    ['a request that has expired', { ...mockExpiredPendingAllowlist(), step: 'request' as const }, true],
    ['an apply that has expired', { ...mockExpiredPendingAllowlist(), step: 'apply' as const }, true],
    ['a cancel of an expired removal', mockAllowlistCancel(EXPIRED_REMOVAL), false],
  ])(
    'should, when %s is queued beside the rules in force, hand its transaction to the panel',
    (_, queued, isExpired) => {
      renderDetails({ policy: IN_FORCE, policies: [IN_FORCE, { ...queued, safe: IN_FORCE.safe }] })

      expect(mockDrawer.mock.lastCall?.[0].queuedTransaction).toEqual({ safeTxHash: queued.safeTxHash, isExpired })
    },
  )

  it('should, when the apply of an expired edit is still queued, keep the rules from being edited and hand the apply to the panel', () => {
    const apply = queuedApply()
    mockQueuedApply.mockReturnValue(apply)

    renderDetails({ policy: IN_FORCE, policies: [IN_FORCE, EXPIRED_EDIT] })

    expect(mockQueuedApply).toHaveBeenLastCalledWith(EXPIRED_EDIT, true)
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(mockDrawer.mock.lastCall?.[0].queuedTransaction).toEqual({ safeTxHash: apply.safeTxHash, isExpired: true })
  })

  it('should, until the queue is read for the apply of an expired edit, let the panel start neither an edit nor a removal', () => {
    mockQueuedApply.mockReturnValue('loading')

    renderDetails({ policy: IN_FORCE, policies: [IN_FORCE, EXPIRED_EDIT] })

    expect(mockDrawer).toHaveBeenLastCalledWith(expect.objectContaining({ onEdit: undefined, onRemove: undefined }))
  })

  it('should, when the queue cannot be read for the apply of an expired edit, let the rules be edited', () => {
    mockQueuedApply.mockReturnValue('failed')

    renderDetails({ policy: IN_FORCE, policies: [IN_FORCE, EXPIRED_EDIT] })

    expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled()
    expect(mockDrawer.mock.lastCall?.[0].onEdit).toBeDefined()
  })
})

describe('AllowlistDetails of a change with a queued cancel', () => {
  const changeWithCancel = () => {
    const policy = asAllowlistChangeRow(mockActiveAllowlist(), withChangeRoot(mockReadyToApplyAllowlist('update')))
    const cancel = mockAllowlistCancel(policy)

    return { policy, cancel, policies: [mockActiveAllowlist(), policy, cancel] }
  }

  it('should tell the panel which cancel is queued for the change', () => {
    const { policy, cancel, policies } = changeWithCancel()

    renderDetails({ policy, policies })

    expect(drawerRelated()).toEqual({ cancel, hasQueuedApply: false })
  })

  it('should open the row of the cancel, when View cancel is clicked', async () => {
    const onOpenPolicy = jest.fn()
    const { policy, cancel, policies } = changeWithCancel()
    const { user } = renderDetails({ policy, policies, onOpenPolicy })

    await user.click(screen.getByRole('button', { name: 'View cancel' }))

    expect(onOpenPolicy).toHaveBeenCalledTimes(1)
    expect(onOpenPolicy).toHaveBeenCalledWith(cancel)
  })

  it('should offer no way to the cancel, when the page can open no other row', () => {
    const { policy, policies } = changeWithCancel()

    renderDetails({ policy, policies })

    expect(screen.getByRole('button', { name: 'View cancel' })).toBeDisabled()
  })

  it('should tell the panel of no cancel, when only the cancel of another change is listed', () => {
    const { policy, cancel } = changeWithCancel()
    const otherCancel = { ...cancel, id: `${faker.string.uuid()}:cancel` }

    renderDetails({ policy, policies: [policy, otherCancel], onOpenPolicy: jest.fn() })

    expect(drawerRelated()).toEqual({ cancel: undefined, hasQueuedApply: false })
    expect(screen.getByRole('button', { name: 'View cancel' })).toBeDisabled()
  })
})

describe('AllowlistDetails of an expired change', () => {
  it.each([
    ['look for the queued apply of an edit that has expired', mockExpiredRequestAllowlist('update'), true],
    ['look for the queued apply of a removal that has expired', mockExpiredRequestAllowlist('remove'), true],
    ['not look for a queued apply of a first setup that has expired', mockExpiredRequestAllowlist('create'), false],
    ['not look for a queued apply of a change that can still be applied', mockReadyToApplyAllowlist('update'), false],
  ])('should %s', (_, policy, isExpired) => {
    renderDetails({ policy })

    expect(mockQueuedApply).toHaveBeenLastCalledWith(policy, isExpired)
  })

  it('should, when another request of the Safe has expired too, not look for its apply on an expired first setup', () => {
    const policy = mockExpiredRequestAllowlist('create')
    const other = { ...mockExpiredRequestAllowlist('update'), id: faker.string.uuid(), safe: policy.safe }

    renderDetails({ policy, policies: [policy, other] })

    expect(mockQueuedApply).toHaveBeenLastCalledWith(policy, false)
  })

  it('should, when the apply of the change is still queued, tell the panel so', () => {
    mockQueuedApply.mockReturnValue(queuedApply())

    renderDetails({ policy: mockExpiredRequestAllowlist('update') })

    expect(drawerRelated()).toEqual({ cancel: undefined, hasQueuedApply: true })
  })

  it('should, when Reject transaction is clicked, open the reject flow of the Safe for the queued apply', async () => {
    const apply = queuedApply()
    mockQueuedApply.mockReturnValue(apply)
    const policy = mockExpiredRequestAllowlist('update')
    const { user, setTxFlow } = renderDetails({ policy })

    await user.click(screen.getByRole('button', { name: 'Reject transaction' }))

    const scope = setTxFlow.mock.calls[0][0] as ReactElement<{ initial: unknown; children: ReactElement }>
    expect(scope.type).toBe(SafeScopeProvider)
    expect(scope.props.initial).toEqual({ chainId: policy.safe.chainId, safeAddress: policy.safe.address })
    expect(scope.props.children.type).toBe(ReplaceTxFlow)
    expect(scope.props.children.props).toEqual({
      txNonce: apply.nonce,
      safeTxHash: apply.safeTxHash,
      proposer: apply.proposer,
    })
  })

  it('should offer no reject, when no apply of the change is left in the queue', () => {
    mockQueuedApply.mockReturnValue(undefined)

    renderDetails({ policy: mockExpiredRequestAllowlist('update') })

    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeDisabled()
    expect(drawerRelated()).toEqual({ cancel: undefined, hasQueuedApply: false })
  })

  it.each(['loading', 'failed'] as const)(
    'should, while the lookup of the queued apply answers %s, tell the panel so and offer no reject',
    (answer) => {
      mockQueuedApply.mockReturnValue(answer)

      renderDetails({ policy: mockExpiredRequestAllowlist('update') })

      expect(drawerRelated()).toEqual({ cancel: undefined, hasQueuedApply: answer })
      expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeDisabled()
    },
  )
})

describe('AllowlistDetails of an expired request', () => {
  const SPACE_ID = '7'

  it.each(['create', 'update', 'remove'] as const)(
    'should, when Discard is clicked on an expired %s, delete its one stored request in CGW',
    async (operation) => {
      const policy = withChangeRoot(mockExpiredRequestAllowlist(operation))
      const deleted = jest.fn()
      server.use(
        http.delete(
          `${GATEWAY_URL}/v1/spaces/:spaceId/chains/:chainId/safes/:safeAddress/policies/requests/:root`,
          ({ params }) => {
            deleted(params)
            return new HttpResponse(null, { status: 204 })
          },
        ),
      )
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow: jest.fn(), setFullWidth: jest.fn() }}>
          <AllowlistDetails policy={policy} policies={[]} onClose={jest.fn()} />
        </TxModalContext.Provider>,
        { routerProps: { query: { spaceId: SPACE_ID } } },
      )

      await user.click(screen.getByRole('button', { name: 'Discard' }))

      await waitFor(() =>
        expect(deleted).toHaveBeenCalledWith({
          spaceId: SPACE_ID,
          chainId: policy.safe.chainId,
          safeAddress: policy.safe.address,
          root: policy.scheduledChange?.root,
        }),
      )
      expect(deleted).toHaveBeenCalledTimes(1)
    },
  )
})
