import { faker } from '@faker-js/faker'
import { Safe__factory } from '@safe-global/utils/types/contracts'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import DrawerNestedTx, { getNestedTxSlot } from '../components/DrawerNestedTx'
import { customTxInfo, txAtNonce } from '../utils/test-helpers'

jest.mock('@/components/transactions/TxDetails/TxData/NestedTransaction/OnChainConfirmation', () => ({
  OnChainConfirmation: ({ isConfirmationView }: { isConfirmationView?: boolean }) => (
    <span>Approved child transaction{isConfirmationView ? '' : ' with its call'}</span>
  ),
}))
jest.mock('@/components/transactions/TxDetails/TxData/NestedTransaction/ExecTransaction', () => ({
  ExecTransaction: ({ isConfirmationView }: { isConfirmationView?: boolean }) => (
    <span>Executed child transaction{isConfirmationView ? '' : ' with its call'}</span>
  ),
}))

const safeInterface = Safe__factory.createInterface()
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'

const detailsWith = (hexData: string) =>
  transactionDetailsBuilder()
    .with({ txData: transactionDataBuilder().with({ hexData }).build() })
    .build()

const approveHashData = () =>
  safeInterface.encodeFunctionData('approveHash', [faker.string.hexadecimal({ length: 64 })])

const execTransactionData = () =>
  safeInterface.encodeFunctionData('execTransaction', [
    fakerChecksummedAddress(),
    0,
    '0x',
    0,
    0,
    0,
    0,
    ZERO_ADDRESS,
    ZERO_ADDRESS,
    '0x',
  ])

describe('DrawerNestedTx', () => {
  it('shows the child transaction an approveHash approves, without repeating the approveHash call', () => {
    render(<DrawerNestedTx details={detailsWith(approveHashData())} />)

    expect(screen.getByText('Approved child transaction')).toBeInTheDocument()
  })

  it('shows the child transaction an execTransaction runs, without repeating the execTransaction call', () => {
    render(<DrawerNestedTx details={detailsWith(execTransactionData())} />)

    expect(screen.getByText('Executed child transaction')).toBeInTheDocument()
  })

  it('shows a placeholder while the details load', () => {
    const { container } = render(<DrawerNestedTx />)

    expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument()
  })

  it('shows nothing for call data that is neither an approval nor an execution', () => {
    const { container } = render(<DrawerNestedTx details={detailsWith('0xa9059cbb')} />)

    expect(container).toBeEmptyDOMElement()
  })
})

describe('getNestedTxSlot', () => {
  const approveHashTx = () => txAtNonce(1, { txInfo: customTxInfo({ methodName: 'approveHash', dataSize: '36' }) })

  it('fills the slot for a nested approval while its details load', () => {
    expect(getNestedTxSlot(approveHashTx(), undefined, false)).toBeDefined()
  })

  it('leaves the slot empty once the details failed, and for other transactions', () => {
    expect(getNestedTxSlot(approveHashTx(), undefined, true)).toBeUndefined()
    expect(
      getNestedTxSlot(txAtNonce(1, { txInfo: customTxInfo({ methodName: 'approve' }) }), undefined, false),
    ).toBeUndefined()
  })
})
