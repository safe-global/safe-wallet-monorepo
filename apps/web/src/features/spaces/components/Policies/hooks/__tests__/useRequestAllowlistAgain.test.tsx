import type { ReactElement } from 'react'
import { renderHook } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import {
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockProcessingAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import RecipientAllowlistFlow from '../../RecipientAllowlistFlow'
import EditRecipientAllowlistFlow from '../../RecipientAllowlistFlow/EditFlow'
import { toAllowlistRules } from '../../RecipientAllowlistFlow/utils/allowlistEdit'
import RemoveAllowlistFlow from '../../RemoveAllowlistFlow'
import { useRequestAllowlistAgain } from '../useRequestAllowlistAgain'

jest.mock('../../RecipientAllowlistFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RecipientAllowlistFlow/EditFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../RemoveAllowlistFlow', () => ({ __esModule: true, default: () => null }))

const DAY = 86_400
const nowSeconds = () => Math.floor(Date.now() / 1_000)

const live = mockActiveAllowlist()
const expiredChange = (operation: 'create' | 'update' | 'remove') =>
  ({
    ...mockActiveAllowlist(),
    id: `0xrequest-${operation}`,
    data: { entries: live.data.entries.slice(1), baseline: live.data.entries },
    scheduledChange: { operation, appliesAt: nowSeconds() - 8 * DAY, expiresAt: nowSeconds() - DAY },
  }) as const

const renderRequestAgain = (policies: Parameters<typeof useRequestAllowlistAgain>[0]) => {
  const setTxFlow = jest.fn()
  const { result } = renderHook(() => useRequestAllowlistAgain(policies), {
    wrapper: ({ children }) => (
      <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
        {children}
      </TxModalContext.Provider>
    ),
  })
  return { requestAgain: result.current, setTxFlow }
}

describe('useRequestAllowlistAgain', () => {
  it('should, for an ended edit, open the edit of the rules in force prefilled with the rules it asked for', () => {
    const change = expiredChange('update')
    const { requestAgain, setTxFlow } = renderRequestAgain([live, change])

    requestAgain(change)?.()

    const flow = setTxFlow.mock.calls[0][0] as ReactElement
    expect(flow.type).toBe(EditRecipientAllowlistFlow)
    expect(flow.props).toEqual({ policy: live, requested: change.data.entries })
  })

  it('should, for an ended removal, open the removal of the rules in force', () => {
    const change = expiredChange('remove')
    const { requestAgain, setTxFlow } = renderRequestAgain([live, change])

    requestAgain(change)?.()

    const flow = setTxFlow.mock.calls[0][0] as ReactElement
    expect(flow.type).toBe(RemoveAllowlistFlow)
    expect(flow.props).toEqual({
      chainId: live.safe.chainId,
      safeAddress: live.safe.address,
      guardAddress: live.enforcement.via === 'guard' ? live.enforcement.guardAddress : undefined,
      rules: toAllowlistRules(live.data.entries),
    })
  })

  it('should, for an ended first allowlist, open a new setup', () => {
    const { requestAgain, setTxFlow } = renderRequestAgain([])

    requestAgain(expiredChange('create'))?.()

    expect((setTxFlow.mock.calls[0][0] as ReactElement).type).toBe(RecipientAllowlistFlow)
  })

  it.each([
    [
      'in delay',
      {
        ...expiredChange('update'),
        id: '0xopen',
        scheduledChange: { operation: 'update', appliesAt: nowSeconds() + DAY },
      },
    ],
    [
      'ready to apply',
      {
        ...expiredChange('update'),
        id: '0xopen',
        scheduledChange: { operation: 'update', appliesAt: nowSeconds() - DAY, expiresAt: nowSeconds() + DAY },
      },
    ],
    ['processing', mockProcessingAllowlist({ id: '0xopen', safe: live.safe, step: 'request' })],
  ] as const)('should offer no flow while another change of the Safe is %s', (_, open) => {
    const { requestAgain } = renderRequestAgain([live, open])

    expect(requestAgain(expiredChange('update'))).toBeUndefined()
  })

  it('should not count an ended change of the Safe as open', () => {
    const { requestAgain } = renderRequestAgain([live, { ...expiredChange('remove'), id: '0xended' }])

    expect(requestAgain(expiredChange('update'))).toBeInstanceOf(Function)
  })

  it('should, when the rules in force wait for the guard to come off, offer no flow for an ended edit', () => {
    const { requestAgain } = renderRequestAgain([{ ...mockAllowlistAwaitingGuardRemoval(), safe: live.safe }])

    expect(requestAgain(expiredChange('update'))).toBeUndefined()
  })

  it('should, when no guard enforces the rules in force, offer no flow for an ended removal', () => {
    const offchain = { ...live, enforcement: { via: 'offchain', source: 'delegates' } } as const
    const { requestAgain } = renderRequestAgain([offchain])

    expect(requestAgain(expiredChange('remove'))).toBeUndefined()
  })

  it.each(['create', 'update'] as const)(
    'should, when an ended %s is on a guard the Safe no longer has, offer no flow',
    (operation) => {
      const { requestAgain } = renderRequestAgain([live])

      expect(requestAgain({ ...expiredChange(operation), onFormerGuard: true })).toBeUndefined()
    },
  )

  it('should, when the Safe has no rules in force left to change, offer no flow for an ended edit', () => {
    const { requestAgain } = renderRequestAgain([])

    expect(requestAgain(expiredChange('update'))).toBeUndefined()
  })
})
