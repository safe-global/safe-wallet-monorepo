import type { ReactElement, ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import type { SubmitCallback } from '@/components/tx-flow/TxFlow'
import {
  MOCK_CHANGE_ROOT,
  mockActiveAllowlist,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockPendingAllowlist,
  withChangeRoot,
} from '../../../../../public/utils/allowlistPolicies'
import CancelAllowlistFlow from '../../../CancelAllowlistFlow'
import { erc20TransferConfiguration } from '../../../mocks/allowlistWorkspace'
import type { AllowlistRow } from '../../../utils/allowlistStatus'
import type { CancelAllowlistRequest } from '../../../utils/cancelAllowlistRequest'
import { useOpenCancelAllowlist } from '../useOpenCancelAllowlist'

type OpenedCancel = ReactElement<
  CancelAllowlistRequest & { chainId: string; safeAddress: string; guardAddress: string; onSubmit?: SubmitCallback }
>

const setTxFlow = jest.fn()

const wrapper = ({ children }: { children: ReactNode }) => (
  <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
    {children}
  </TxModalContext.Provider>
)

const renderOpenCancel = (policy: AllowlistRow, onSubmit?: SubmitCallback) =>
  renderHook(() => useOpenCancelAllowlist(policy, undefined, onSubmit), { wrapper }).result.current

const openedCancel = (): OpenedCancel => setTxFlow.mock.lastCall?.[0]

const guardOf = ({ enforcement }: AllowlistRow) => (enforcement.via === 'guard' ? enforcement.guardAddress : undefined)

describe('useOpenCancelAllowlist', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should, for an edit in delay, open the cancel of that edit on the Safe and guard of the row', () => {
    const edit = withChangeRoot(mockAllowlistChangePending())

    renderOpenCancel(edit)?.()

    expect(openedCancel().type).toBe(CancelAllowlistFlow)
    expect(openedCancel().props).toMatchObject({
      chainId: edit.safe.chainId,
      safeAddress: edit.safe.address,
      guardAddress: guardOf(edit),
      change: 'edit',
      root: MOCK_CHANGE_ROOT,
    })
  })

  it('should, for a removal in delay, open the cancel of the removal', () => {
    renderOpenCancel(withChangeRoot(mockAllowlistRemovalScheduled()))?.()

    expect(openedCancel().props).toMatchObject({ change: 'removal', root: MOCK_CHANGE_ROOT })
  })

  it('should, for the queued apply of an edit, open the cancel at the nonce of the apply', () => {
    const nonce = faker.number.int({ min: 1, max: 500 })
    const apply = withChangeRoot(mockPendingAllowlist({ operation: 'update', step: 'apply', nonce }))

    renderOpenCancel(apply)?.()

    expect(openedCancel().props).toMatchObject({ change: 'edit', root: MOCK_CHANGE_ROOT, nonce })
  })

  it('should give the cancel the rules that CGW stored for the change', () => {
    const stored = [erc20TransferConfiguration(faker.finance.ethereumAddress(), [faker.finance.ethereumAddress()])]
    const edit = withChangeRoot(mockAllowlistChangePending())
    const { result } = renderHook(() => useOpenCancelAllowlist(edit, stored, undefined), { wrapper })

    result.current?.()

    expect(openedCancel().props.configurations).toBe(stored)
  })

  it('should, when the opened cancel is submitted, pass the submit on to the given callback', () => {
    const onSubmit = jest.fn()
    const submitted = {
      txId: `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`,
    }
    renderOpenCancel(withChangeRoot(mockAllowlistChangePending()), onSubmit)?.()

    openedCancel().props.onSubmit?.(submitted)

    expect(onSubmit).toHaveBeenCalledWith(submitted)
  })

  it.each<[string, () => AllowlistRow]>([
    ['an allowlist with no change requested', mockActiveAllowlist],
    ['a change in delay whose root is unknown', mockAllowlistChangePending],
    [
      'the queued request of an edit',
      () => withChangeRoot(mockPendingAllowlist({ operation: 'update', step: 'request' })),
    ],
  ])('should, for %s, offer no cancel', (_, build) => {
    expect(renderOpenCancel(build())).toBeUndefined()
  })
})
