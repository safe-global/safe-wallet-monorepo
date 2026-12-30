import { render } from '@/src/tests/test-utils'
import { useTransactionData } from '@/src/features/ConfirmTx/hooks/useTransactionData'
import { ConfirmationsSheetContainer } from './ConfirmationsSheet.container'

jest.mock('@/src/features/ConfirmTx/hooks/useTransactionData')
jest.mock('@/src/features/AddressBook', () => ({ ContactDisplayNameContainer: () => null }))
jest.mock('expo-router/react-navigation', () => ({
  ...jest.requireActual('expo-router/react-navigation'),
  useRoute: () => ({ params: { txId: 'tx-id' } }),
}))

const setTransactionData = (result: Partial<ReturnType<typeof useTransactionData>>) =>
  jest.mocked(useTransactionData).mockReturnValue(result as ReturnType<typeof useTransactionData>)

describe('ConfirmationsSheetContainer', () => {
  it('shows the sheet while the transaction is loading', () => {
    setTransactionData({ data: undefined, isLoading: true })

    const { getByText } = render(<ConfirmationsSheetContainer />)

    expect(getByText('Confirmations')).toBeTruthy()
  })
})
