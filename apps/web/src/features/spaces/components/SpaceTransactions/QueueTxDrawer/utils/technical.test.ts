import { faker } from '@faker-js/faker'
import type {
  Erc20Token,
  MultisigExecutionDetails,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxTechnical } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { getDomainHash, getSafeTxMessageHash } from '@safe-global/utils/utils/safe-hashes'
import {
  moduleExecutionDetailsBuilder,
  multisigConfirmationBuilder,
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { getTechnical } from './technical'
import { addressInfo, customTxInfo, randomAddress } from './test-helpers'

const SAFE_ADDRESS = randomAddress()
const CHAIN_ID = '1'

const technical = (args: Partial<Parameters<typeof getTechnical>[0]> = {}) =>
  getTechnical({
    isLoading: false,
    isError: false,
    onRetry: jest.fn(),
    chainId: CHAIN_ID,
    safeAddress: SAFE_ADDRESS,
    safeVersion: '1.4.1',
    ...args,
  })

const ready = (result: QueueTxTechnical) => {
  if (result.state !== 'ready') {
    throw new Error(`Expected ready, got ${result.state}`)
  }
  return result
}

const field = (result: QueueTxTechnical, label: string) =>
  ready(result).data.find((item) => item.label === label)?.value

describe('getTechnical', () => {
  it('is loading until the details arrive', () => {
    expect(technical({ details: undefined, isLoading: true })).toEqual({ state: 'loading' })
  })

  it('offers a retry when the details failed to load', () => {
    const onRetry = jest.fn()

    expect(technical({ details: undefined, isError: true, onRetry })).toEqual({ state: 'error', onRetry })
  })

  describe('a multisig transaction', () => {
    const to = randomAddress()
    const hexData = '0xa9059cbb' + '0'.repeat(128)
    const signer = addressInfo()
    const signature = faker.string.hexadecimal({ length: 130, casing: 'lower' })
    const execution: MultisigExecutionDetails = multisigExecutionDetailsBuilder()
      .with({
        nonce: 42,
        safeTxGas: '0',
        baseGas: '0',
        gasPrice: '0',
        gasToken: ZERO_ADDRESS,
        refundReceiver: { value: randomAddress() },
        confirmations: [
          multisigConfirmationBuilder().with({ signer, signature }).build(),
          multisigConfirmationBuilder().with({ signature: null }).build(),
        ],
      })
      .build()
    const details: TransactionDetails = transactionDetailsBuilder()
      .with({
        detailedExecutionInfo: execution,
        txData: transactionDataBuilder()
          .with({ to: { value: to }, value: '1000', hexData, operation: 0, dataDecoded: { method: 'transfer' } })
          .build(),
      })
      .build()
    const safeTxData = {
      to,
      value: '1000',
      data: hexData,
      operation: 0,
      safeTxGas: '0',
      baseGas: '0',
      gasPrice: '0',
      gasToken: execution.gasToken,
      refundReceiver: execution.refundReceiver.value,
      nonce: 42,
    }

    it('lists the Safe transaction fields and the signatures it has', () => {
      expect(ready(technical({ details })).data).toEqual([
        { label: 'To', value: to, mono: true, party: { address: to } },
        { label: 'Value', value: '1000', mono: true },
        { label: 'Data', value: hexData, mono: true, hex: true },
        { label: 'Operation', value: '0 (call)' },
        { label: 'SafeTxGas', value: '0', mono: true },
        { label: 'BaseGas', value: '0', mono: true },
        { label: 'GasPrice', value: '0', mono: true },
        { label: 'GasToken', value: ZERO_ADDRESS, mono: true },
        {
          label: 'RefundReceiver',
          value: execution.refundReceiver.value,
          mono: true,
          party: { address: execution.refundReceiver.value },
        },
        { label: 'Nonce', value: '42', mono: true },
        { label: 'Signature 1', value: signature, mono: true },
      ])
    })

    it('numbers only the confirmations that carry a signature', () => {
      const approvedFirst = {
        ...details,
        detailedExecutionInfo: { ...execution, confirmations: [...execution.confirmations].reverse() },
      }

      expect(
        ready(technical({ details: approvedFirst })).data.filter(({ label }) => label.startsWith('Signature')),
      ).toEqual([{ label: 'Signature 1', value: signature, mono: true }])
    })

    it('names the decoded method', () => {
      expect(ready(technical({ details })).method).toBe('transfer')
    })

    it('lists the domain, message and safeTxHash hashes', () => {
      expect(ready(technical({ details })).hashes).toEqual([
        {
          label: 'Domain hash',
          value: getDomainHash({ chainId: CHAIN_ID, safeAddress: SAFE_ADDRESS, safeVersion: '1.4.1' }),
          mono: true,
        },
        { label: 'Message hash', value: getSafeTxMessageHash({ safeVersion: '1.4.1', safeTxData }), mono: true },
        { label: 'safeTxHash', value: execution.safeTxHash, mono: true },
      ])
    })

    it('lists only the safeTxHash until the Safe version is known', () => {
      expect(ready(technical({ details, safeVersion: undefined })).hashes).toEqual([
        { label: 'safeTxHash', value: execution.safeTxHash, mono: true },
      ])
    })

    it('leaves out the domain hash when it cannot be computed', () => {
      const labels = ready(technical({ details, safeAddress: 'not-an-address' })).hashes.map(({ label }) => label)

      expect(labels).toEqual(['Message hash', 'safeTxHash'])
    })

    it('gives the whole transaction as JSON', () => {
      expect(JSON.parse(ready(technical({ details })).json)).toEqual({
        ...safeTxData,
        signatures: [
          { signer: signer.value, signature },
          { signer: execution.confirmations[1].signer.value, signature: null },
        ],
        safeTxHash: execution.safeTxHash,
      })
    })
  })

  describe('the address fields', () => {
    const party = (result: QueueTxTechnical, label: string) =>
      ready(result).data.find((item) => item.label === label)?.party

    const known = (address: string) => ({ value: address, name: faker.company.name(), logoUri: faker.image.url() })

    const tokenInfo = (address: string): Erc20Token => ({
      address,
      decimals: 18,
      logoUri: faker.image.url(),
      name: faker.finance.currencyName(),
      symbol: faker.finance.currencyCode(),
      type: 'ERC20',
    })

    it('names To, GasToken and RefundReceiver from the gateway address index first', () => {
      const to = known(fakerChecksummedAddress())
      const gasToken = known(fakerChecksummedAddress())
      const refundReceiver = known(fakerChecksummedAddress())
      const details = transactionDetailsBuilder()
        .with({
          detailedExecutionInfo: multisigExecutionDetailsBuilder()
            .with({
              gasToken: gasToken.value,
              gasTokenInfo: tokenInfo(gasToken.value),
              refundReceiver: { value: refundReceiver.value, name: faker.person.fullName() },
            })
            .build(),
          txData: transactionDataBuilder()
            .with({
              to: { value: to.value },
              addressInfoIndex: { [to.value]: to, [gasToken.value]: gasToken, [refundReceiver.value]: refundReceiver },
            })
            .build(),
        })
        .build()

      const result = technical({ details })

      expect(party(result, 'To')).toEqual({ address: to.value, name: to.name, logoUri: to.logoUri })
      expect(party(result, 'GasToken')).toEqual({
        address: gasToken.value,
        name: gasToken.name,
        logoUri: gasToken.logoUri,
      })
      expect(party(result, 'RefundReceiver')).toEqual({
        address: refundReceiver.value,
        name: refundReceiver.name,
        logoUri: refundReceiver.logoUri,
      })
    })

    it("names To after the custom transaction's recipient first", () => {
      const to = known(fakerChecksummedAddress())
      const details = transactionDetailsBuilder()
        .with({
          txInfo: customTxInfo({ to }),
          txData: transactionDataBuilder()
            .with({ to: { value: to.value }, addressInfoIndex: { [to.value]: known(to.value) } })
            .build(),
        })
        .build()

      expect(party(technical({ details }), 'To')).toEqual({ address: to.value, name: to.name, logoUri: to.logoUri })
    })

    it('falls back to the names the transaction carries', () => {
      const to = known(fakerChecksummedAddress())
      const refundReceiver = known(fakerChecksummedAddress())
      const details = transactionDetailsBuilder()
        .with({
          detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ refundReceiver }).build(),
          txData: transactionDataBuilder().with({ to, addressInfoIndex: null }).build(),
        })
        .build()

      const result = technical({ details })

      expect(party(result, 'To')).toEqual({ address: to.value, name: to.name, logoUri: to.logoUri })
      expect(party(result, 'RefundReceiver')).toEqual({
        address: refundReceiver.value,
        name: refundReceiver.name,
        logoUri: refundReceiver.logoUri,
      })
    })

    it("names GasToken after its token when the address index doesn't list it", () => {
      const gasToken = fakerChecksummedAddress()
      const gasTokenInfo = tokenInfo(gasToken)
      const details = transactionDetailsBuilder()
        .with({
          detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ gasToken, gasTokenInfo }).build(),
          txData: transactionDataBuilder().with({ addressInfoIndex: null }).build(),
        })
        .build()

      expect(party(technical({ details }), 'GasToken')).toEqual({
        address: gasToken,
        name: gasTokenInfo.name,
        logoUri: gasTokenInfo.logoUri,
      })
    })

    it('shows a zero GasToken and RefundReceiver as plain text, even with native gasTokenInfo', () => {
      const details = transactionDetailsBuilder()
        .with({
          detailedExecutionInfo: multisigExecutionDetailsBuilder()
            .with({
              gasToken: ZERO_ADDRESS,
              gasTokenInfo: { ...tokenInfo(ZERO_ADDRESS), type: 'NATIVE_TOKEN' },
              refundReceiver: { value: ZERO_ADDRESS },
            })
            .build(),
        })
        .build()

      const result = technical({ details })

      expect(field(result, 'GasToken')).toBe(ZERO_ADDRESS)
      expect(party(result, 'GasToken')).toBeUndefined()
      expect(field(result, 'RefundReceiver')).toBe(ZERO_ADDRESS)
      expect(party(result, 'RefundReceiver')).toBeUndefined()
    })

    it('keeps To as text when there is no transaction data', () => {
      const details = transactionDetailsBuilder().with({ txData: null }).build()

      expect(party(technical({ details }), 'To')).toBeUndefined()
    })
  })

  it.each([
    [1, '1 (delegate call)'],
    [2, '2'],
  ])('describes operation %i as %s', (operation, label) => {
    const details = transactionDetailsBuilder()
      .with({
        txData: transactionDataBuilder()
          .with({ operation: operation as 0 | 1 })
          .build(),
      })
      .build()

    expect(field(technical({ details }), 'Operation')).toBe(label)
  })

  it('falls back to an empty call when there is no transaction data', () => {
    const details = transactionDetailsBuilder().with({ txData: null }).build()

    const result = ready(technical({ details }))

    expect(result.method).toBeUndefined()
    expect(result.data.slice(0, 4)).toEqual([
      { label: 'To', value: '', mono: true },
      { label: 'Value', value: '0', mono: true },
      { label: 'Data', value: '0x', mono: true, hex: true },
      { label: 'Operation', value: '0 (call)' },
    ])
  })

  it('lists no gas fields, signatures, message hash or safeTxHash for a module transaction', () => {
    const to = randomAddress()
    const details = transactionDetailsBuilder()
      .with({
        detailedExecutionInfo: moduleExecutionDetailsBuilder().build(),
        txData: transactionDataBuilder()
          .with({ to: { value: to }, value: '0', hexData: '0x' })
          .build(),
      })
      .build()

    const result = ready(technical({ details }))

    expect(result.data.map(({ label }) => label)).toEqual(['To', 'Value', 'Data', 'Operation'])
    expect(result.hashes.map(({ label }) => label)).toEqual(['Domain hash'])
    expect(JSON.parse(result.json)).toEqual({ to, value: '0', data: '0x', operation: 0 })
  })
})
