import { fakerChecksummedAddress } from '@/tests/test-utils'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { FEE_COLLECTORS } from '../../constants'
import { paysUntrustedRefund } from '../paysUntrustedRefund'

const FEE_COLLECTOR = FEE_COLLECTORS[0]

describe('paysUntrustedRefund', () => {
  it('is false when the transaction pays no refund', () => {
    expect(paysUntrustedRefund({ gasPrice: '0', refundReceiver: fakerChecksummedAddress() })).toBe(false)
  })

  it('is false when the refund goes to a fee collector', () => {
    expect(paysUntrustedRefund({ gasPrice: '1', refundReceiver: FEE_COLLECTOR })).toBe(false)
  })

  it('is false when the refund goes to a fee collector written in lowercase', () => {
    expect(paysUntrustedRefund({ gasPrice: '1', refundReceiver: FEE_COLLECTOR.toLowerCase() })).toBe(false)
  })

  it('is true when the refund goes to an address that is not a fee collector', () => {
    expect(paysUntrustedRefund({ gasPrice: '1', refundReceiver: fakerChecksummedAddress() })).toBe(true)
  })

  it('is true when the refund goes to the zero address, which pays whoever executes', () => {
    expect(paysUntrustedRefund({ gasPrice: '1', refundReceiver: ZERO_ADDRESS })).toBe(true)
  })

  it('is true when the refund receiver is missing', () => {
    expect(paysUntrustedRefund({ gasPrice: '1', refundReceiver: undefined })).toBe(true)
  })

  it('is false when the gas price is missing', () => {
    expect(paysUntrustedRefund({ gasPrice: undefined, refundReceiver: fakerChecksummedAddress() })).toBe(false)
  })
})
