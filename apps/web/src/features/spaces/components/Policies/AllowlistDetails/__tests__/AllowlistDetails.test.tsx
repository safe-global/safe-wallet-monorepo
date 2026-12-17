import type { ReactElement } from 'react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderWithUserEvent, screen, waitFor } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import {
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistChangePending,
  mockPendingAllowlistUpdate,
} from '../../../../public/utils/allowlistPolicies'
import { mockActiveSpendingLimit } from '../../../../public/utils/policies'
import CancelAllowlistFlow from '../../CancelAllowlistFlow'
import EditRecipientAllowlistFlow from '../../RecipientAllowlistFlow/EditFlow'
import RemoveGuardFlow from '../../RemoveGuardFlow'
import RemoveAllowlistFlow from '../../RemoveAllowlistFlow'
import { toAllowlistRules } from '../../RecipientAllowlistFlow/utils/allowlistEdit'
import AllowlistDetails from '..'

jest.mock('../hooks/useAllowlistDetails', () => ({ useAllowlistDetails: () => ({}) }))
jest.mock('../../CancelAllowlistFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RecipientAllowlistFlow/EditFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RemoveGuardFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RemoveAllowlistFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../AllowlistDrawer/AllowlistDrawer', () => ({
  __esModule: true,
  default: ({
    onEdit,
    onRemove,
    onRemoveGuard,
    onDiscard,
    onCancel,
    isChangeInProgress,
  }: {
    onEdit?: () => void
    onRemove?: () => void
    onRemoveGuard?: () => void
    onDiscard?: () => void
    onCancel?: () => void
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
      <button type="button" onClick={onDiscard} disabled={!onDiscard}>
        Discard
      </button>
      <button type="button" onClick={onCancel} disabled={!onCancel}>
        Cancel edit
      </button>
    </>
  ),
}))

const SPACE_ID = '11111111-1111-1111-1111-111111111111'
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

  describe('cancelling a requested edit', () => {
    const openCancel = async () => {
      const setTxFlow = jest.fn()
      const onClose = jest.fn()
      const pending = mockAllowlistChangePending()
      if (!pending.scheduledChange) {
        throw new Error('The pending allowlist has no scheduled change')
      }
      const root = faker.string.hexadecimal({ length: 64, casing: 'lower' })
      const policy = {
        ...pending,
        enforcement: { via: 'guard', guardAddress: fakerChecksummedAddress() },
        scheduledChange: { ...pending.scheduledChange, root },
      } as const
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <AllowlistDetails policy={policy} policies={[]} onClose={onClose} />
        </TxModalContext.Provider>,
      )
      await user.click(screen.getByRole('button', { name: 'Cancel edit' }))

      const flow = setTxFlow.mock.calls[0][0] as ReactElement<{ root: string; onSubmit: () => void }>
      return { flow, root, onClose }
    }

    it('should, when Cancel edit is clicked, open the cancel with the root of the edit', async () => {
      const { flow, root } = await openCancel()

      expect(flow.type).toBe(CancelAllowlistFlow)
      expect(flow.props.root).toBe(root)
    })

    it('should, when the cancel is submitted, close the panel, so that Finish returns to the table with no panel', async () => {
      const { flow, onClose } = await openCancel()

      flow.props.onSubmit()

      expect(onClose).toHaveBeenCalledTimes(1)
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

  it.each([
    ['edit', 'update'],
    ['removal', 'remove'],
  ] as const)(
    'should, when Discard is clicked on an expired %s, delete its one stored request in CGW',
    async (_, operation) => {
      const root = faker.string.hexadecimal({ length: 64, casing: 'lower' })
      const nowSeconds = Math.floor(Date.now() / 1_000)
      const policy = {
        ...mockActiveAllowlist(),
        scheduledChange: { operation, appliesAt: nowSeconds - 8 * DAY, expiresAt: nowSeconds - DAY, root },
      } as const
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
          root,
        }),
      )
      expect(deleted).toHaveBeenCalledTimes(1)
    },
  )
})
