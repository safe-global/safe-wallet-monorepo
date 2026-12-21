import { faker } from '@faker-js/faker'
import { render, within } from '@/tests/test-utils'
import { useAddressBookItem } from '@/hooks/useAllAddressBooks'
import BridgeTransaction from './confirmation-views/BridgeTransaction'
import { mockPendingBridgeTxInfo } from './confirmation-views/BridgeTransaction/BridgeTransaction.storyData'
import { LifiSwapTransaction } from './confirmation-views/LifiSwapTransaction'
import { mockLifiSwapTxInfo } from './confirmation-views/LifiSwapTransaction/LifiSwapTransaction.storyData'

jest.mock('@/hooks/useAllAddressBooks', () => ({
  ...jest.requireActual('@/hooks/useAllAddressBooks'),
  useAddressBookItem: jest.fn(),
}))
jest.mock('@/hooks/useChainId', () => ({ __esModule: true, default: () => '1' }))
jest.mock('@/hooks/useSafeAddress', () => ({ __esModule: true, default: () => mockSafeAddress }))
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  ...jest.requireActual('@/hooks/useChains'),
  useChain: (chainId: string) => ({
    chainId,
    theme: { backgroundColor: '#fff', textColor: '#000' },
    blockExplorerUriTemplate: { address: 'https://explorer.example/' + chainId + '/{{address}}' },
  }),
}))

const mockSafeAddress = faker.finance.ethereumAddress()

const cases = [
  {
    label: 'Bridge',
    row: 'recipient',
    renderRow: (value: string) => (
      <BridgeTransaction txInfo={{ ...mockPendingBridgeTxInfo, recipient: { value, name: 'GnosisSafeProxy' } }} />
    ),
  },
  {
    label: 'LI.FI swap',
    row: 'receiver',
    renderRow: (value: string) => (
      <LifiSwapTransaction
        isPreview
        txInfo={{ ...mockLifiSwapTxInfo, recipient: { value, name: 'GnosisSafeProxy' } }}
      />
    ),
  },
]

describe.each(cases)('$label recipient', ({ row, renderRow }) => {
  afterEach(() => {
    jest.mocked(useAddressBookItem).mockReset()
  })

  it.each([true, false])('shows the full address and icon with a saved contact: %s', async (saved) => {
    const value = faker.finance.ethereumAddress()
    const name = faker.person.fullName()
    if (saved) {
      jest.mocked(useAddressBookItem).mockReturnValue({ name } as ReturnType<typeof useAddressBookItem>)
    }

    const { getByTestId } = render(renderRow(value))
    const recipient = getByTestId(row)

    expect(await within(recipient).findByText(saved ? name : 'GnosisSafeProxy')).toBeVisible()
    expect(within(recipient).getByText(value)).toBeVisible()
    expect(within(recipient).getByTestId('copy-btn-icon')).toBeInTheDocument()
    expect(recipient.querySelector('.icon')).toBeInTheDocument()
  })
})

it('uses the destination name and explorer for the same address on a different chain', async () => {
  const { getByTestId } = render(cases[0].renderRow(mockSafeAddress))
  const recipient = within(getByTestId('recipient'))

  expect(await recipient.findByText('GnosisSafeProxy')).toBeVisible()
  expect(useAddressBookItem).toHaveBeenCalledWith(mockSafeAddress, mockPendingBridgeTxInfo.toChain)
  expect(recipient.getByRole('link')).toHaveAttribute(
    'href',
    `https://explorer.example/${mockPendingBridgeTxInfo.toChain}/${mockSafeAddress}`,
  )
})
