import userEvent from '@testing-library/user-event'
import CheckWallet from '@/components/common/CheckWallet'
import { TxModalContext } from '@/components/tx-flow'
import { RemoveModuleGuardFlow } from '@/components/tx-flow/flows/RemoveModuleGuardFlow'
import { useGuardSetterAccess } from '@/features/policy-guard/public/hooks/useGuardSetterAccess'
import { useModuleGuard } from '@/features/policy-guard/public/hooks/useModuleGuard'
import { SET_MODULE_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import ModuleGuard from '..'

jest.mock('@/hooks/useSafeInfo')
jest.mock('@/components/common/CheckWallet')
jest.mock('@/features/policy-guard/public/hooks/useModuleGuard')
jest.mock('@/features/policy-guard/public/hooks/useGuardSetterAccess')

const GUARD_SETTER_NOTE = {
  refused: /The policy guard refuses this removal/,
  checking: 'Checking whether the guard can be removed…',
  failed: 'Failed to check whether the guard can be removed',
}

describe('ModuleGuard', () => {
  beforeEach(() => {
    jest.mocked(useGuardSetterAccess).mockReturnValue({ status: 'allowed', refetch: jest.fn() })
  })

  it.each(['refused', 'checking', 'failed'] as const)(
    'should, when the check of the transaction guard is %s, disable the delete button and say why',
    (status) => {
      const transactionGuard = fakerChecksummedAddress()
      mockSafeInfo({ chainId: '11155111' })
      jest.mocked(CheckWallet).mockImplementation(({ children }) => children(true))
      jest.mocked(useModuleGuard).mockReturnValue({
        isSupported: true,
        transactionGuard,
        moduleGuard: fakerChecksummedAddress(),
        isLoading: false,
        error: undefined,
        refetch: jest.fn(),
      })
      jest.mocked(useGuardSetterAccess).mockReturnValue({ status, refetch: jest.fn() })

      render(<ModuleGuard />)

      expect(screen.getByRole('button', { name: 'Remove module guard' })).toBeDisabled()
      expect(screen.getByText(GUARD_SETTER_NOTE[status])).toBeInTheDocument()
      expect(useGuardSetterAccess).toHaveBeenCalledWith(SET_MODULE_GUARD_SELECTOR, transactionGuard)
    },
  )

  it('should, when the Safe has a module guard, show the address of the module guard', () => {
    const moduleGuard = fakerChecksummedAddress()
    mockSafeInfo({ chainId: '11155111' })
    jest.mocked(CheckWallet).mockImplementation(({ children }) => children(true))
    jest.mocked(useModuleGuard).mockReturnValue({
      isSupported: true,
      moduleGuard,
      isLoading: false,
      error: undefined,
      refetch: jest.fn(),
    })

    render(<ModuleGuard />)

    expect(screen.getByText('Module guard')).toBeInTheDocument()
    expect(screen.getByText(moduleGuard)).toBeInTheDocument()
    expect(screen.queryByText('No module guard set')).not.toBeInTheDocument()
  })

  it('should, when the user clicks the delete button, open the flow that removes the module guard', async () => {
    const moduleGuard = fakerChecksummedAddress()
    const setTxFlow = jest.fn()
    mockSafeInfo({ chainId: '11155111' })
    jest.mocked(CheckWallet).mockImplementation(({ children }) => children(true))
    jest.mocked(useModuleGuard).mockReturnValue({
      isSupported: true,
      moduleGuard,
      isLoading: false,
      error: undefined,
      refetch: jest.fn(),
    })

    render(
      <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
        <ModuleGuard />
      </TxModalContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Remove module guard' }))

    expect(setTxFlow).toHaveBeenCalledTimes(1)
    expect(setTxFlow).toHaveBeenCalledWith(
      expect.objectContaining({ type: RemoveModuleGuardFlow, props: { address: moduleGuard } }),
    )
  })

  it('should, when the wallet may not create a transaction, disable the delete button', () => {
    mockSafeInfo({ chainId: '11155111' })
    jest.mocked(CheckWallet).mockImplementation(({ children }) => children(false))
    jest.mocked(useModuleGuard).mockReturnValue({
      isSupported: true,
      moduleGuard: fakerChecksummedAddress(),
      isLoading: false,
      error: undefined,
      refetch: jest.fn(),
    })

    render(<ModuleGuard />)

    expect(screen.getByRole('button', { name: 'Remove module guard' })).toBeDisabled()
  })

  it('should, when the Safe has no module guard, say that no module guard is set', () => {
    mockSafeInfo({ chainId: '11155111' })
    jest.mocked(useModuleGuard).mockReturnValue({
      isSupported: true,
      moduleGuard: undefined,
      isLoading: false,
      error: undefined,
      refetch: jest.fn(),
    })

    render(<ModuleGuard />)

    expect(screen.getByText('No module guard set')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove module guard' })).not.toBeInTheDocument()
  })

  it('should, when the read of the module guard is in progress, show a placeholder', () => {
    mockSafeInfo({ chainId: '11155111' })
    jest.mocked(useModuleGuard).mockReturnValue({
      isSupported: true,
      moduleGuard: undefined,
      isLoading: true,
      error: undefined,
      refetch: jest.fn(),
    })

    const { container } = render(<ModuleGuard />)

    expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument()
    expect(screen.queryByText('No module guard set')).not.toBeInTheDocument()
  })

  it('should, when the read of the module guard fails, show the error and read again on retry', async () => {
    const refetch = jest.fn()
    mockSafeInfo({ chainId: '11155111' })
    jest.mocked(useModuleGuard).mockReturnValue({
      isSupported: true,
      moduleGuard: undefined,
      isLoading: false,
      error: new Error('The RPC did not answer'),
      refetch,
    })

    render(<ModuleGuard />)
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(screen.getByText('Failed to load the module guard')).toBeInTheDocument()
    expect(screen.queryByText('No module guard set')).not.toBeInTheDocument()
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('should, when the Safe does not support a module guard, render nothing', () => {
    mockSafeInfo({ chainId: '11155111', version: '1.4.1' })
    jest.mocked(useModuleGuard).mockReturnValue({
      isSupported: false,
      moduleGuard: undefined,
      isLoading: false,
      error: undefined,
      refetch: jest.fn(),
    })

    const { container } = render(<ModuleGuard />)

    expect(container).toBeEmptyDOMElement()
  })
})
