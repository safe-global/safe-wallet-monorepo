import type { Mock, MockedFunction } from 'vitest'
import { fireEvent, render, screen } from '@/tests/test-utils'
import { NestedSafesList } from '.'
import useSafeInfo from '@/hooks/useSafeInfo'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { useHasFeature } from '@/hooks/useChains'
import { useOwnersGetSafesByOwnerV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/owners'
import { TxModalContext, type TxModalContextType } from '@/components/tx-flow'
import { faker } from '@faker-js/faker'

vi.mock('@/hooks/useChains', () => ({
  default: vi.fn(() => ({ configs: [] })),
  useHasFeature: vi.fn(() => true),
  useChain: vi.fn(() => ({
    chainId: '1',
    shortName: 'eth',
    blockExplorerUriTemplate: { address: 'https://etherscan.io/address/{{address}}', txHash: '', api: '' },
  })),
}))

vi.mock('@/hooks/useSafeInfo')

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/owners', () => ({
  useOwnersGetSafesByOwnerV1Query: vi.fn(),
}))

const mockWriteScope: Mock = vi.fn(() => ({ scope: 'local', canRename: true }))
vi.mock('@/features/spaces/public/hooks/useAddressBookWriteScope', () => ({
  useAddressBookWriteScope: (...args: unknown[]) => mockWriteScope(...args),
}))

vi.mock('@/hooks/useSafeDisplayName', () => ({ useSafeDisplayName: () => 'Nested name' }))

vi.mock('@/components/address-book/EntryDialog', () => {
  const Mock = ({ scope, defaultValues }: { scope?: string; defaultValues?: { address: string } }) => (
    <div data-testid="entry-dialog" data-scope={scope} data-address={defaultValues?.address} />
  )
  Mock.displayName = 'EntryDialog'
  return { default: Mock }
})

vi.mock('@/components/common/CheckWallet', () => ({
  default: ({ children }: { children: (isOk: boolean) => React.ReactNode }) => children(true),
}))

const mockSafeAddress = faker.finance.ethereumAddress()
const mockSetTxFlow = vi.fn()

const renderWithTxFlow = () => {
  const txModalValue: TxModalContextType = {
    txFlow: undefined,
    setTxFlow: mockSetTxFlow,
    setFullWidth: vi.fn(),
  }

  return render(
    <TxModalContext.Provider value={txModalValue}>
      <NestedSafesList />
    </TxModalContext.Provider>,
  )
}

describe('NestedSafesList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(useHasFeature as MockedFunction<typeof useHasFeature>).mockReturnValue(true)
    ;(useSafeInfo as MockedFunction<typeof useSafeInfo>).mockReturnValue({
      safeAddress: mockSafeAddress,
      safe: extendedSafeInfoBuilder()
        .with({ address: { value: mockSafeAddress } })
        .with({ deployed: true })
        .build(),
      safeLoaded: true,
    } as ReturnType<typeof useSafeInfo>)
    ;(useOwnersGetSafesByOwnerV1Query as MockedFunction<typeof useOwnersGetSafesByOwnerV1Query>).mockReturnValue({
      currentData: { safes: [] },
    } as unknown as ReturnType<typeof useOwnersGetSafesByOwnerV1Query>)
    mockWriteScope.mockReturnValue({ scope: 'local', canRename: true })
  })

  const withNestedSafe = () => {
    ;(useOwnersGetSafesByOwnerV1Query as MockedFunction<typeof useOwnersGetSafesByOwnerV1Query>).mockReturnValue({
      currentData: { safes: [faker.finance.ethereumAddress()] },
    } as unknown as ReturnType<typeof useOwnersGetSafesByOwnerV1Query>)
  }

  const renameButton = () => screen.getByTestId('rename-nested-safe-btn')

  it('renders the nested Safes empty state', () => {
    renderWithTxFlow()

    expect(screen.getByText('Nested Safes')).toBeInTheDocument()
    expect(screen.getByText(/You don't have any Nested Safes yet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add nested Safe/i })).toBeEnabled()
  })

  it('enables rename for a Safe the viewer may rename', () => {
    withNestedSafe()
    renderWithTxFlow()

    expect(renameButton()).toBeEnabled()
  })

  it('scopes the rename by the parent Safe, not the nested one', () => {
    withNestedSafe()
    renderWithTxFlow()

    expect(mockWriteScope.mock.calls[0][0]).toBe(mockSafeAddress)
  })

  it('writes the nested address under the scope inherited from the parent', () => {
    withNestedSafe()
    mockWriteScope.mockReturnValue({ scope: 'workspace', canRename: true })
    renderWithTxFlow()

    fireEvent.click(renameButton())

    const dialog = screen.getByTestId('entry-dialog')
    expect(dialog).toHaveAttribute('data-scope', 'workspace')
    expect(dialog.getAttribute('data-address')).not.toBe(mockSafeAddress)
  })

  it('disables rename for a member looking at a workspace Safe', () => {
    withNestedSafe()
    mockWriteScope.mockReturnValue({ scope: 'local', canRename: false })
    renderWithTxFlow()

    expect(renameButton()).toBeDisabled()
  })
})
