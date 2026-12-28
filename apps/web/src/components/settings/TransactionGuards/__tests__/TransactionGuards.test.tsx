import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { render, screen, waitFor } from '@/tests/test-utils'
import userEvent from '@testing-library/user-event'
import { TxModalContext } from '@/components/tx-flow'
import { RemoveGuardFlow } from '@/components/tx-flow/flows/RemoveGuardFlow'
import { useGuardSetterAccess } from '@/features/policy-guard/public/hooks/useGuardSetterAccess'
import { SET_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import { zeroPadValue } from 'ethers'
import TransactionGuards from '..'
import type { ReactNode } from 'react'

jest.mock('@/components/common/CheckWallet', () => ({
  __esModule: true,
  default: ({ children }: { children: (isOk: boolean) => ReactNode }) => children(true),
}))

jest.mock('@/features/policy-guard/public/hooks/useGuardSetterAccess')

const MOCK_GUARD = zeroPadValue('0x01', 20)
const EMPTY_LABEL = 'No transaction guard set'

describe('TransactionGuards', () => {
  const extendedSafeInfo = extendedSafeInfoBuilder().build()

  const mockSafeWithGuard = () =>
    jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
      safe: { ...extendedSafeInfo, guard: { value: MOCK_GUARD } },
      safeAddress: extendedSafeInfo.address.value,
      safeError: undefined,
      safeLoading: false,
      safeLoaded: true,
    })

  beforeEach(() => {
    jest.mocked(useGuardSetterAccess).mockReturnValue({ isAllowed: true, isRefused: false, refetch: jest.fn() })
  })

  it('should, when the guard can be removed, open the flow that removes it', async () => {
    const setTxFlow = jest.fn()
    mockSafeWithGuard()

    render(
      <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
        <TransactionGuards />
      </TxModalContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Remove transaction guard' }))

    expect(setTxFlow).toHaveBeenCalledWith(
      expect.objectContaining({ type: RemoveGuardFlow, props: { address: MOCK_GUARD } }),
    )
  })

  it('should, when the policy guard refuses the call, disable the delete button and say why', () => {
    mockSafeWithGuard()
    jest.mocked(useGuardSetterAccess).mockReturnValue({ isAllowed: false, isRefused: true, refetch: jest.fn() })

    render(<TransactionGuards />)

    expect(screen.getByRole('button', { name: 'Remove transaction guard' })).toBeDisabled()
    expect(
      screen.getByText('This Safe account has an active allowlist. Remove the allowlist on the Policies page first.'),
    ).toBeInTheDocument()
    expect(useGuardSetterAccess).toHaveBeenCalledWith(SET_GUARD_SELECTOR)
  })

  it('should, while the policy guard has not answered, disable the delete button', () => {
    mockSafeWithGuard()
    jest.mocked(useGuardSetterAccess).mockReturnValue({ isAllowed: false, isRefused: false, refetch: jest.fn() })

    render(<TransactionGuards />)

    expect(screen.getByRole('button', { name: 'Remove transaction guard' })).toBeDisabled()
  })

  it('should render placeholder label without an tx guard', async () => {
    jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
      safe: extendedSafeInfo,
      safeAddress: '0x123',
      safeError: undefined,
      safeLoading: false,
      safeLoaded: true,
    }))

    const utils = render(<TransactionGuards />)
    await waitFor(() => expect(utils.getByText(EMPTY_LABEL)).toBeDefined())
  })

  it('should render null if safe is loading', async () => {
    jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
      safe: extendedSafeInfo,
      safeAddress: '',
      safeError: undefined,
      safeLoading: true,
      safeLoaded: false,
    }))

    const utils = render(<TransactionGuards />)
    expect(utils.container.children.length).toEqual(0)
  })

  it('should render null if safe version < 1.3.0', async () => {
    jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
      safe: {
        ...extendedSafeInfo,
        guard: null,
        chainId: '4',
        version: '1.2.0',
      },
      safeAddress: '0x123',
      safeError: undefined,
      safeLoading: false,
      safeLoaded: true,
    }))

    const utils = render(<TransactionGuards />)
    expect(utils.container.children.length).toEqual(0)
  })

  it('should render tx guard address if defined', async () => {
    jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
      safe: {
        ...extendedSafeInfo,
        guard: {
          value: MOCK_GUARD,
        },
      },
      safeAddress: '0x123',
      safeError: undefined,
      safeLoading: false,
      safeLoaded: true,
    }))

    const utils = render(<TransactionGuards />)
    await waitFor(() => expect(utils.getByText(MOCK_GUARD)).toBeDefined())
  })
})
