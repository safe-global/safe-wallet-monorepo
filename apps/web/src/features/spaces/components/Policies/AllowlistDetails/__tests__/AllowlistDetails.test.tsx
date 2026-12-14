import type { ReactElement } from 'react'
import { faker } from '@faker-js/faker'
import { fakerChecksummedAddress, renderWithUserEvent, screen } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import {
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockPendingAllowlistUpdate,
} from '../../../../public/utils/allowlistPolicies'
import { mockActiveSpendingLimit } from '../../../../public/utils/policies'
import EditRecipientAllowlistFlow from '../../RecipientAllowlistFlow/EditFlow'
import RemoveGuardFlow from '../../RemoveGuardFlow'
import RemoveAllowlistFlow from '../../RemoveAllowlistFlow'
import { toAllowlistRules } from '../../RecipientAllowlistFlow/utils/allowlistEdit'
import AllowlistDetails from '..'

jest.mock('../hooks/useAllowlistDetails', () => ({ useAllowlistDetails: () => ({}) }))
jest.mock('../../RecipientAllowlistFlow/EditFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RemoveGuardFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RemoveAllowlistFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../AllowlistDrawer/AllowlistDrawer', () => ({
  __esModule: true,
  default: ({
    onEdit,
    onRemove,
    onRemoveGuard,
    onRequestAgain,
    isChangeInProgress,
  }: {
    onEdit?: () => void
    onRemove?: () => void
    onRemoveGuard?: () => void
    onRequestAgain?: () => void
    isChangeInProgress?: boolean
  }) => (
    <>
      <button type="button" onClick={onEdit} disabled={isChangeInProgress}>
        Edit
      </button>
      <button type="button" onClick={onRemove}>
        Remove
      </button>
      <button type="button" onClick={onRemoveGuard}>
        Remove guard
      </button>
      <button type="button" onClick={onRequestAgain} disabled={!onRequestAgain}>
        Request again
      </button>
    </>
  ),
}))

const DAY = 86_400

describe('AllowlistDetails', () => {
  it('should open the edit flow for the allowlist, when Edit is clicked', async () => {
    const setTxFlow = jest.fn()
    const policy = mockActiveAllowlist()
    const { user } = renderWithUserEvent(
      <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
        <AllowlistDetails policy={policy} policies={[]} onClose={jest.fn()} />
      </TxModalContext.Provider>,
    )

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    const flow = setTxFlow.mock.calls[0][0] as ReactElement<{ policy: unknown }>
    expect(flow.type).toBe(EditRecipientAllowlistFlow)
    expect(flow.props.policy).toBe(policy)
  })

  it('should, when the row of a change to the allowlist is listed beside it, keep its rules from being edited', () => {
    const policy = mockActiveAllowlist()
    const change = { ...mockPendingAllowlistUpdate(), safe: policy.safe }

    renderWithUserEvent(<AllowlistDetails policy={policy} policies={[policy, change]} onClose={jest.fn()} />)

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
  })

  it('should, when only other policies of the Safe are listed beside it, let its rules be edited', () => {
    const policy = mockActiveAllowlist()
    const spendingLimit = { ...mockActiveSpendingLimit(), safe: policy.safe }

    renderWithUserEvent(<AllowlistDetails policy={policy} policies={[policy, spendingLimit]} onClose={jest.fn()} />)

    expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled()
  })

  it('should, when Remove is clicked on an allowlist the guard enforces, open the removal with its guard and rules', async () => {
    const setTxFlow = jest.fn()
    const guardAddress = fakerChecksummedAddress()
    const policy = { ...mockActiveAllowlist(), enforcement: { via: 'guard', guardAddress } } as const
    const { user } = renderWithUserEvent(
      <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
        <AllowlistDetails policy={policy} policies={[]} onClose={jest.fn()} />
      </TxModalContext.Provider>,
    )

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

  it('should, when Remove guard is clicked on an applied removal, open the guard removal for its Safe alone', async () => {
    const setTxFlow = jest.fn()
    const policy = mockAllowlistAwaitingGuardRemoval()
    const { user } = renderWithUserEvent(
      <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
        <AllowlistDetails policy={policy} policies={[]} onClose={jest.fn()} />
      </TxModalContext.Provider>,
    )

    await user.click(screen.getByRole('button', { name: 'Remove guard' }))

    const flow = setTxFlow.mock.calls[0][0] as ReactElement
    expect(flow.type).toBe(RemoveGuardFlow)
    expect(flow.props).toEqual({ chainId: policy.safe.chainId, safeAddress: policy.safe.address })
  })

  it('should, when the change listed beside it has ended, let its rules be edited', () => {
    const nowSeconds = Math.floor(Date.now() / 1_000)
    const policy = mockActiveAllowlist()
    const expired = {
      ...mockActiveAllowlist(),
      id: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
      safe: policy.safe,
      scheduledChange: { operation: 'update', appliesAt: nowSeconds - 8 * DAY, expiresAt: nowSeconds - DAY },
    } as const
    const applied = {
      ...expired,
      id: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
      scheduledChange: { ...expired.scheduledChange, closedAs: 'applied' },
    } as const

    renderWithUserEvent(<AllowlistDetails policy={policy} policies={[policy, expired, applied]} onClose={jest.fn()} />)

    expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled()
  })

  it('should, when Request again is clicked, call the flow it was given', async () => {
    const onRequestAgain = jest.fn()
    const { user } = renderWithUserEvent(
      <AllowlistDetails
        policy={mockActiveAllowlist()}
        policies={[]}
        onClose={jest.fn()}
        onRequestAgain={onRequestAgain}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Request again' }))

    expect(onRequestAgain).toHaveBeenCalledTimes(1)
  })
})
