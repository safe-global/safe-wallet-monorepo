import { render, screen } from '@/tests/test-utils'
import { getNestedTxSlot } from '../components/getNestedTxSlot'
import { customTxInfo, txAtNonce } from '../utils/test-helpers'
import {
  approveHashHexData,
  approveHashTxInfo,
  detailsWithHexData,
  execTransactionHexData,
  execTransactionTxInfo,
} from '../utils/nestedTxTestData'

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

const approveHashTx = () => txAtNonce(1, { txInfo: approveHashTxInfo() })
const execTransactionTx = () => txAtNonce(1, { txInfo: execTransactionTxInfo() })

const renderSlot = (...args: Parameters<typeof getNestedTxSlot>) => {
  const slot = getNestedTxSlot(...args)
  if (!slot) throw new Error('Expected a nested transaction slot')
  return render(slot)
}

describe('getNestedTxSlot', () => {
  it('shows the child transaction an approveHash approves, without repeating the approveHash call', () => {
    renderSlot(approveHashTx(), detailsWithHexData(approveHashHexData()), false)

    expect(screen.getByText('Approved child transaction')).toBeInTheDocument()
  })

  it('shows the child transaction an execTransaction runs, without repeating the execTransaction call', () => {
    renderSlot(execTransactionTx(), detailsWithHexData(execTransactionHexData()), false)

    expect(screen.getByText('Executed child transaction')).toBeInTheDocument()
  })

  it('shows a placeholder while the details load', () => {
    const { container } = renderSlot(approveHashTx(), undefined, false)

    expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument()
  })

  it('leaves the slot empty when the loaded call data is neither an approval nor an execution', () => {
    expect(getNestedTxSlot(approveHashTx(), detailsWithHexData('0xa9059cbb'), false)).toBeUndefined()
  })

  it('leaves the slot empty once the details failed', () => {
    expect(getNestedTxSlot(approveHashTx(), undefined, true)).toBeUndefined()
  })

  it('leaves the slot empty for a transaction that is not nested', () => {
    const tx = txAtNonce(1, { txInfo: customTxInfo({ methodName: 'approve' }) })

    expect(getNestedTxSlot(tx, detailsWithHexData(approveHashHexData()), false)).toBeUndefined()
  })
})
