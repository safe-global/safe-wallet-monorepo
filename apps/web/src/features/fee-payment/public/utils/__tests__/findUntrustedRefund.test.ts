import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { Multi_send__factory, Safe__factory } from '@safe-global/utils/types/contracts'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { FEE_COLLECTORS } from '../../constants'
import { EXEC_TRANSACTION_SELECTOR } from '@/services/tx/nestedTxEnvelope'
import { findUntrustedRefund, MAX_NESTING_DEPTH } from '../findUntrustedRefund'

const FEE_COLLECTOR = FEE_COLLECTORS[0]

const encodeExecTransaction = ({
  gasPrice,
  refundReceiver,
  data = '0x',
}: {
  gasPrice: string
  refundReceiver: string
  data?: string
}) =>
  Safe__factory.createInterface().encodeFunctionData('execTransaction', [
    fakerChecksummedAddress(),
    0,
    data,
    0,
    0,
    21000,
    gasPrice,
    ZERO_ADDRESS,
    refundReceiver,
    '0x01',
  ])

const encodeMultiSend = (callData: string[]) =>
  Multi_send__factory.createInterface().encodeFunctionData('multiSend', [
    encodeMultiSendData(callData.map((data) => ({ to: fakerChecksummedAddress(), value: '0', data, operation: 0 }))),
  ])

const wrapInMultiSends = (data: string, levels: number): string =>
  levels === 0 ? data : wrapInMultiSends(encodeMultiSend([data]), levels - 1)

const noRefund = { gasPrice: '0', refundReceiver: ZERO_ADDRESS }

describe('findUntrustedRefund', () => {
  describe('the transaction itself', () => {
    it('finds nothing when it pays no refund', () => {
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
      const refundReceiver = fakerChecksummedAddress()

      expect(findUntrustedRefund({ gasPrice: '1', refundReceiver })).toEqual({
        kind: 'untrusted',
        refundReceiver,
        nested: false,
      })
    })

    it('finds a refund to the zero address, which pays whoever executes', () => {
      expect(findUntrustedRefund({ gasPrice: '1', refundReceiver: ZERO_ADDRESS })).toEqual({
        kind: 'untrusted',
        refundReceiver: ZERO_ADDRESS,
        nested: false,
      })
    })

    it('finds a refund without a receiver', () => {
      expect(findUntrustedRefund({ gasPrice: '1' })).toEqual({ kind: 'untrusted', nested: false })
    })
  })

  describe('nested Safe transactions', () => {
    it('finds a refund in a Safe transaction that the transaction executes', () => {
      const refundReceiver = fakerChecksummedAddress()
      const data = encodeExecTransaction({ gasPrice: '1', refundReceiver })

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'untrusted', refundReceiver, nested: true })
    })

    it('finds a refund whose calldata has an upper-case selector', () => {
      const refundReceiver = fakerChecksummedAddress()
      const data = encodeExecTransaction({ gasPrice: '1', refundReceiver }).replace(
        EXEC_TRANSACTION_SELECTOR,
        '0x6A761202',
      )

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'untrusted', refundReceiver, nested: true })
    })

    it('finds a refund whose signatures are not padded, which a strict ABI decoder rejects', () => {
      const refundReceiver = fakerChecksummedAddress()
      const data = encodeExecTransaction({ gasPrice: '1', refundReceiver }).slice(0, -62)

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'untrusted', refundReceiver, nested: true })
    })

    it('finds a refund in a Safe transaction inside a MultiSend', () => {
      const refundReceiver = fakerChecksummedAddress()
      const data = encodeMultiSend(['0x', encodeExecTransaction({ gasPrice: '1', refundReceiver })])

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'untrusted', refundReceiver, nested: true })
    })

    it('finds a refund in a Safe transaction inside a MultiSend inside a MultiSend', () => {
      const refundReceiver = fakerChecksummedAddress()
      const data = wrapInMultiSends(encodeExecTransaction({ gasPrice: '1', refundReceiver }), 2)

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'untrusted', refundReceiver, nested: true })
    })

    it('finds a refund in a Safe transaction that a nested Safe transaction executes', () => {
      const refundReceiver = fakerChecksummedAddress()
      const innerTx = encodeExecTransaction({ gasPrice: '1', refundReceiver })
      const data = encodeExecTransaction({ gasPrice: '0', refundReceiver: ZERO_ADDRESS, data: innerTx })

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'untrusted', refundReceiver, nested: true })
    })

    it('finds a refund in a MultiSend that a nested Safe transaction executes', () => {
      const refundReceiver = fakerChecksummedAddress()
      const batch = encodeMultiSend([encodeExecTransaction({ gasPrice: '1', refundReceiver })])
      const data = encodeExecTransaction({ gasPrice: '0', refundReceiver: ZERO_ADDRESS, data: batch })

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'untrusted', refundReceiver, nested: true })
    })

    it('finds a refund at the deepest nesting it unpacks', () => {
      const refundReceiver = fakerChecksummedAddress()
      const data = wrapInMultiSends(encodeExecTransaction({ gasPrice: '1', refundReceiver }), MAX_NESTING_DEPTH - 1)

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'untrusted', refundReceiver, nested: true })
    })

    it('finds nothing when every nested Safe transaction refunds a fee collector', () => {
      const data = encodeMultiSend([encodeExecTransaction({ gasPrice: '1', refundReceiver: FEE_COLLECTOR }), '0x'])

      expect(findUntrustedRefund({ ...noRefund, data })).toBeUndefined()
    })
  })

  describe('nested calldata that cannot be read', () => {
    it('reports a Safe transaction call too short to hold its refund parameters', () => {
      const data = encodeMultiSend([
        EXEC_TRANSACTION_SELECTOR,
        encodeExecTransaction({ gasPrice: '0', refundReceiver: FEE_COLLECTOR }),
      ])

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'unreadable' })
    })

    it('reports a MultiSend that does not decode', () => {
      const data = `${encodeMultiSend(['0x']).slice(0, 10)}1234`

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'unreadable' })
    })

    it('reports a nested Safe transaction whose data runs past the calldata', () => {
      const innerTx = encodeExecTransaction({ gasPrice: '0', refundReceiver: ZERO_ADDRESS, data: '0x1234' })
      const data = innerTx.slice(0, 2 + (4 + 11 * 32) * 2)

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'unreadable' })
    })

    it('reports nesting deeper than it unpacks', () => {
      const data = wrapInMultiSends(
        encodeExecTransaction({ gasPrice: '0', refundReceiver: FEE_COLLECTOR }),
        MAX_NESTING_DEPTH,
      )

      expect(findUntrustedRefund({ ...noRefund, data })).toEqual({ kind: 'unreadable' })
    })
  })
})
