import { faker } from '@faker-js/faker'
import { ZeroAddress } from 'ethers'
import { render, within } from '@/tests/test-utils'
import { useAddressBookItem } from '@/hooks/useAllAddressBooks'
import { SellOrder } from '.'
import { mockSwapOrderTxInfo } from '@/components/tx/confirmation-views/SwapOrder/SwapOrder.storyData'

vi.mock('@/hooks/useAllAddressBooks', async () => ({
  ...(await vi.importActual('@/hooks/useAllAddressBooks')),
  useAddressBookItem: vi.fn(),
}))
vi.mock('@/hooks/useChainId', () => ({ default: () => '1' }))
vi.mock('@/hooks/useSafeAddress', () => ({ default: () => mockSafeAddress }))
vi.mock('@/utils/wallets', () => ({ isSmartContract: vi.fn().mockResolvedValue(true) }))
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/contracts', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/contracts')),
  useContractsGetContractV1Query: () => ({ data: { name: 'GnosisSafeProxy' } }),
}))

const mockSafeAddress = faker.finance.ethereumAddress()

afterEach(() => {
  vi.mocked(useAddressBookItem).mockReset()
})

it.each([true, false])('shows the CoW receiver with a saved contact: %s', async (saved) => {
  const receiver = faker.finance.ethereumAddress()
  const name = faker.person.fullName()
  if (saved) {
    vi.mocked(useAddressBookItem).mockReturnValue({ name } as ReturnType<typeof useAddressBookItem>)
  }

  const { getByTestId } = render(<SellOrder order={{ ...mockSwapOrderTxInfo, receiver }} />)
  const recipient = getByTestId('recipient')

  expect(await within(recipient).findByText(saved ? name : 'GnosisSafeProxy')).toBeVisible()
  expect(within(recipient).getByText(receiver)).toBeVisible()
  expect(within(recipient).getByTestId('copy-btn-icon')).toBeInTheDocument()
  expect(recipient.querySelector('.icon')).toBeInTheDocument()
})

it.each([null, ZeroAddress])('shows the CoW owner when receiver is %s', async (receiver) => {
  const order = { ...mockSwapOrderTxInfo, owner: mockSafeAddress, receiver }

  const { getByTestId } = render(<SellOrder order={order} />)

  expect(await within(getByTestId('recipient')).findByText(mockSafeAddress)).toBeVisible()
  expect(getByTestId('recipient')).toHaveTextContent('This Safe account')
})
