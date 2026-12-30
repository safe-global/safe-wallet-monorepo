import type { MockedFunction } from 'vitest'
import NameChip from './NameChip'
import useAddressBook from '@/hooks/useAddressBook'
import { useAddressName } from '@/components/common/NamedAddressInfo'
import { txDataBuilder } from '@/tests/builders/safeTx'
import { render, screen } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'

// Mock the hooks
vi.mock('@/hooks/useAddressBook')
vi.mock('@/components/common/NamedAddressInfo')

describe('NameChip', () => {
  const mockUseAddressBook = useAddressBook as MockedFunction<typeof useAddressBook>
  const mockUseAddressName = useAddressName as MockedFunction<typeof useAddressName>

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should render nothing when no address is provided', () => {
    mockUseAddressName.mockReturnValue({ name: undefined, logoUri: undefined, isUnverifiedContract: false })
    render(<NameChip />)
    expect(screen.queryByTestId('name-chip')).not.toBeInTheDocument()
  })

  it('should render nothing when address is provided but no name or logo', () => {
    const mockAddress = faker.finance.ethereumAddress()
    mockUseAddressName.mockReturnValue({ name: undefined, logoUri: undefined, isUnverifiedContract: false })
    mockUseAddressBook.mockReturnValue({})

    const txData = txDataBuilder()
      .with({
        to: { value: mockAddress },
      })
      .build()

    render(<NameChip txData={txData} />)
    expect(screen.queryByTestId('name-chip')).not.toBeInTheDocument()
  })

  it('should prioritize address book name over txInfo name', () => {
    const mockAddress = faker.finance.ethereumAddress()
    const addressBookName = 'Address Book Name'
    const txInfoName = 'TxInfo Name'

    mockUseAddressName.mockReturnValue({ name: txInfoName, logoUri: undefined, isUnverifiedContract: false })
    mockUseAddressBook.mockReturnValue({ [mockAddress]: addressBookName })

    const txData = txDataBuilder()
      .with({
        to: { value: mockAddress, name: txInfoName },
      })
      .build()

    render(<NameChip txData={txData} />)
    expect(screen.getByText(addressBookName)).toBeInTheDocument()
    expect(screen.queryByText(txInfoName)).not.toBeInTheDocument()
  })

  it('should display name and logo when provided', () => {
    const mockAddress = faker.finance.ethereumAddress()
    mockUseAddressName.mockReturnValue({ name: 'Test Contract', logoUri: 'test-logo.png', isUnverifiedContract: false })
    mockUseAddressBook.mockReturnValue({})

    const txData = txDataBuilder()
      .with({
        to: { value: mockAddress },
      })
      .build()

    render(<NameChip txData={txData} />)
    expect(screen.getByText('Test Contract')).toBeInTheDocument()
    expect(screen.getByRole('presentation')).toHaveAttribute('src', 'test-logo.png')
  })
})
