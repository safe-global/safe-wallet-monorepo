import { faker } from '@faker-js/faker'
import { getAddress, Interface } from 'ethers'
import { Severity, ThreatStatus } from '@safe-global/utils/features/safe-shield/types'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { EXEC_TRANSACTION_SELECTOR } from '@/services/tx/nestedTxEnvelope'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { getUntrustedGasRefundResult } from '../untrustedGasRefund'

const buildSafeTx = (overrides: { gasPrice: string; refundReceiver: string; data?: string }) =>
  safeTxBuilder()
    .with({
      data: safeTxDataBuilder()
        .with({ data: '0x', ...overrides })
        .build(),
    })
    .build()

const randomAddress = () => getAddress(faker.finance.ethereumAddress())

const safeInterface = new Interface([
  'function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address payable refundReceiver, bytes signatures)',
])

const encodeNestedRefund = (refundReceiver: string) =>
  safeInterface.encodeFunctionData('execTransaction', [
    randomAddress(),
    0,
    '0x',
    0,
    0,
    0,
    1,
    ZERO_ADDRESS,
    refundReceiver,
    '0x',
  ])

describe('getUntrustedGasRefundResult', () => {
  it('returns nothing without a transaction', () => {
    expect(getUntrustedGasRefundResult(undefined)).toBeUndefined()
  })

  it('returns nothing when the transaction pays no refund', () => {
    expect(getUntrustedGasRefundResult(buildSafeTx({ gasPrice: '0', refundReceiver: randomAddress() }))).toBeUndefined()
  })

  it('flags a refund to an unknown address as critical and names the address', () => {
    const refundReceiver = randomAddress()

    const result = getUntrustedGasRefundResult(buildSafeTx({ gasPrice: '1', refundReceiver }))

    expect(result).toEqual({
      severity: Severity.CRITICAL,
      type: ThreatStatus.UNTRUSTED_GAS_REFUND,
      title: 'Gas refund to an unknown address',
      description: expect.stringContaining(
        'This transaction pays a gas refund to an address that is not a Safe fee collector',
      ),
      addresses: [{ address: refundReceiver }],
    })
  })

  it('flags a refund to the zero address as paid to whoever executes the transaction', () => {
    const result = getUntrustedGasRefundResult(buildSafeTx({ gasPrice: '1', refundReceiver: ZERO_ADDRESS }))

    expect(result?.severity).toBe(Severity.CRITICAL)
    expect(result?.description).toContain('This transaction pays a gas refund to whoever executes it')
    expect(result?.addresses).toBeUndefined()
  })

  it('says the refund is paid by the nested Safe transaction and names its receiver', () => {
    const refundReceiver = randomAddress()

    const result = getUntrustedGasRefundResult(
      buildSafeTx({ gasPrice: '0', refundReceiver: ZERO_ADDRESS, data: encodeNestedRefund(refundReceiver) }),
    )

    expect(result?.description).toContain(
      'A Safe transaction nested in this one pays a gas refund to an address that is not a Safe fee collector',
    )
    expect(result?.addresses).toEqual([{ address: refundReceiver }])
  })

  it('says a nested refund to the zero address is paid to whoever executes the transaction', () => {
    const result = getUntrustedGasRefundResult(
      buildSafeTx({ gasPrice: '0', refundReceiver: ZERO_ADDRESS, data: encodeNestedRefund(ZERO_ADDRESS) }),
    )

    expect(result?.description).toContain(
      'A Safe transaction nested in this one pays a gas refund to whoever executes it',
    )
    expect(result?.addresses).toBeUndefined()
  })

  it('flags a nested refund it cannot read as critical', () => {
    const result = getUntrustedGasRefundResult(
      buildSafeTx({ gasPrice: '0', refundReceiver: ZERO_ADDRESS, data: EXEC_TRANSACTION_SELECTOR }),
    )

    expect(result).toEqual(
      expect.objectContaining({
        severity: Severity.CRITICAL,
        type: ThreatStatus.UNTRUSTED_GAS_REFUND,
        title: 'Gas refund could not be verified',
      }),
    )
  })
})
