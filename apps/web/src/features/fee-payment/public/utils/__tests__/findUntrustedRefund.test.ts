import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { Multi_send__factory, Safe__factory } from '@safe-global/utils/types/contracts'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { FEE_COLLECTORS } from '../../constants'
import { findUntrustedRefund } from '../findUntrustedRefund'

const FEE_COLLECTOR = FEE_COLLECTORS[0]

const encodeExecTransaction = ({ gasPrice, refundReceiver }: { gasPrice: string; refundReceiver: string }) =>
  Safe__factory.createInterface().encodeFunctionData('execTransaction', [
    fakerChecksummedAddress(),
    0,
    '0x',
    0,
    0,
    21000,
    gasPrice,
    ZERO_ADDRESS,
    refundReceiver,
    '0x',
  ])

const encodeMultiSend = (callData: string[]) =>
  Multi_send__factory.createInterface().encodeFunctionData('multiSend', [
    encodeMultiSendData(callData.map((data) => ({ to: fakerChecksummedAddress(), value: '0', data, operation: 0 }))),
  ])

const noRefund = { gasPrice: '0', refundReceiver: ZERO_ADDRESS }

describe('findUntrustedRefund', () => {
  it('finds nothing when the transaction pays no refund', () => {
    expect(
      findUntrustedRefund({ gasPrice: '0', refundReceiver: fakerChecksummedAddress(), data: '0x' }),
    ).toBeUndefined()
  })

  it('finds nothing when the gas price is missing', () => {
    expect(findUntrustedRefund({ refundReceiver: fakerChecksummedAddress() })).toBeUndefined()
  })

  it('finds nothing when the refund goes to a fee collector', () => {
    expect(findUntrustedRefund({ gasPrice: '1', refundReceiver: FEE_COLLECTOR })).toBeUndefined()
  })

  it('finds nothing when the refund goes to a fee collector written in lowercase', () => {
    expect(findUntrustedRefund({ gasPrice: '1', refundReceiver: FEE_COLLECTOR.toLowerCase() })).toBeUndefined()
  })

  it('finds a refund to an address that is not a fee collector', () => {
    const refund = { gasPrice: '1', refundReceiver: fakerChecksummedAddress() }

    expect(findUntrustedRefund(refund)).toEqual(refund)
  })

  it('finds a refund to the zero address, which pays whoever executes', () => {
    const refund = { gasPrice: '1', refundReceiver: ZERO_ADDRESS }

    expect(findUntrustedRefund(refund)).toEqual(refund)
  })

  it('finds a refund without a receiver', () => {
    expect(findUntrustedRefund({ gasPrice: '1' })).toEqual({ gasPrice: '1' })
  })

  it('finds a refund in a nested Safe transaction that the transaction executes', () => {
    const refundReceiver = fakerChecksummedAddress()
    const data = encodeExecTransaction({ gasPrice: '1', refundReceiver })

    expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ gasPrice: '1', refundReceiver })
  })

  it('finds a refund in a nested Safe transaction inside a MultiSend', () => {
    const refundReceiver = fakerChecksummedAddress()
    const data = encodeMultiSend(['0x', encodeExecTransaction({ gasPrice: '1', refundReceiver })])

    expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ gasPrice: '1', refundReceiver })
  })

  it('finds nothing when a nested Safe transaction refunds a fee collector', () => {
    const data = encodeMultiSend([encodeExecTransaction({ gasPrice: '1', refundReceiver: FEE_COLLECTOR })])

    expect(findUntrustedRefund({ ...noRefund, data })).toBeUndefined()
  })

  it('finds nothing when the nested Safe transaction calldata does not decode', () => {
    const data = encodeExecTransaction({ gasPrice: '1', refundReceiver: fakerChecksummedAddress() }).slice(0, 74)

    expect(findUntrustedRefund({ ...noRefund, data })).toBeUndefined()
  })
})
