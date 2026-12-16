import { faker } from '@faker-js/faker'
import type { MultiSend, Transaction, TransactionData } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { TypeSectionKind } from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { multiSendTxInfo } from '@/tests/builders/dataDecoded'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { getMultiSendCalls, getOrderPrice, getTypeSection } from './typeSection'
import {
  addressInfo,
  approveHashTxInfo,
  customTxInfo,
  drawerSource,
  NATIVE,
  queuedTx,
  randomAddress,
  swapOrderTxInfo,
  transferTxInfo,
  twapOrderTxInfo,
} from './test-helpers'

const plain = (text: string) => ({ kind: 'text', text, tone: undefined })
const UNAVAILABLE = { kind: 'unavailable' }

const multiSendData = (calls: MultiSend[], overrides: Partial<TransactionData> = {}): TransactionData =>
  transactionDataBuilder()
    .with({
      operation: 1,
      trustedDelegateCallTarget: true,
      dataDecoded: {
        method: 'multiSend',
        parameters: [{ name: 'transactions', type: 'bytes', value: '0x', valueDecoded: calls }],
      },
      ...overrides,
    })
    .build()

const section = (
  tx: Transaction,
  sourceOverrides: Parameters<typeof drawerSource>[1] = {},
  options: { expired?: boolean; detailsError?: boolean; native?: typeof NATIVE } = {},
) =>
  getTypeSection(drawerSource(tx, sourceOverrides), {
    native: 'native' in options ? options.native : NATIVE,
    expired: options.expired ?? false,
    detailsError: options.detailsError ?? false,
  })

describe('getMultiSendCalls', () => {
  it('returns the decoded calls of a multiSend', () => {
    const calls: MultiSend[] = [{ operation: 0, value: '0', to: randomAddress(), data: null }]

    expect(getMultiSendCalls(multiSendData(calls))).toEqual(calls)
  })

  it('returns undefined when the gateway could not decode the calls', () => {
    expect(getMultiSendCalls(transactionDataBuilder().with({ dataDecoded: null }).build())).toBeUndefined()
  })

  it('returns undefined without transaction data', () => {
    expect(getMultiSendCalls(undefined)).toBeUndefined()
  })
})

describe('getOrderPrice', () => {
  it('gives the price of one sell token in buy tokens', () => {
    expect(getOrderPrice(swapOrderTxInfo())).toBe('1 WETH = 3,000 USDC')
  })

  it('is undefined when the sell amount is zero', () => {
    expect(getOrderPrice(swapOrderTxInfo({ sellAmount: '0' }))).toBeUndefined()
  })

  it('is undefined when the buy amount is zero', () => {
    expect(getOrderPrice(swapOrderTxInfo({ buyAmount: '0' }))).toBeUndefined()
  })
})

describe('getTypeSection', () => {
  it.each([
    ['transfer', transferTxInfo({ type: 'NATIVE_COIN', value: '1' })],
    ['nested approveHash', approveHashTxInfo()],
  ])('has no section for a %s', (_, txInfo) => {
    expect(section(queuedTx(txInfo))).toEqual({ kind: TypeSectionKind.NONE })
  })

  describe('swap orders', () => {
    const filled = { executedSellAmount: '0', executedBuyAmount: '0', executedFee: '0' }

    it('lists the details of an open market sell order', () => {
      const order = swapOrderTxInfo({ kind: 'sell', orderClass: 'market', status: 'open', ...filled })

      expect(section(queuedTx(order))).toEqual({
        kind: TypeSectionKind.SWAP_ORDER,
        expired: false,
        rows: [
          { label: 'Order', value: plain('Market sell order') },
          { label: 'Price', value: plain('1 WETH = 3,000 USDC') },
          { label: 'Expiry', value: plain(formatDateTime(order.validUntil * 1000)) },
          { label: 'Status', value: plain('Open') },
          { label: 'Via', value: plain('CoW Protocol') },
          { label: 'Filled', value: plain('0 WETH → 0 USDC') },
          { label: 'Surplus', value: UNAVAILABLE },
          { label: 'Total fees', value: plain('0 USDC') },
          { label: 'Order ID', value: { kind: 'mono', text: order.uid } },
        ],
      })
    })

    it('names a limit buy order and its limit price', () => {
      const result = section(queuedTx(swapOrderTxInfo({ kind: 'buy', orderClass: 'limit' })))

      expect(result).toMatchObject({
        rows: expect.arrayContaining([
          { label: 'Order', value: plain('Limit buy order') },
          { label: 'Limit price', value: plain('1 WETH = 3,000 USDC') },
        ]),
      })
    })

    it('says an order of an unknown class and side is an order of an unknown side', () => {
      const result = section(queuedTx(swapOrderTxInfo({ orderClass: 'unknown', kind: 'unknown' })))

      expect(result).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Order', value: plain('Order') }]),
      })
    })

    it('leaves out the price when an amount is zero', () => {
      const result = section(queuedTx(swapOrderTxInfo({ buyAmount: '0' })))

      expect(result.kind === TypeSectionKind.SWAP_ORDER && result.rows.map(({ label }) => label)).not.toContain('Price')
    })

    it.each([
      ['presignaturePending', 'Open'],
      ['fulfilled', 'Filled'],
      ['cancelled', 'Cancelled'],
      ['expired', 'Expired'],
      ['unknown', 'Unknown'],
      ['somethingNew', 'Unknown'],
    ])('shows the %s status as %s', (status, label) => {
      const order = swapOrderTxInfo({ status: status as ReturnType<typeof swapOrderTxInfo>['status'] })

      expect(section(queuedTx(order))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Status', value: plain(label) }]),
      })
    })

    it('says an open order that sold some is partly filled, as its Filled row shows', () => {
      const order = swapOrderTxInfo({
        status: 'open',
        executedSellAmount: '500000000000000000',
        executedBuyAmount: '1500000000',
      })

      expect(section(queuedTx(order))).toMatchObject({
        rows: expect.arrayContaining([
          { label: 'Status', value: plain('Partly filled') },
          { label: 'Filled', value: plain('0.5 WETH → 1,500 USDC') },
        ]),
      })
    })

    it('says the fill and fees are unavailable when the order leaves them out', () => {
      const order = twapOrderTxInfo({ executedSellAmount: null, executedBuyAmount: null, executedFee: null })

      expect(section(queuedTx(order))).toMatchObject({
        rows: expect.arrayContaining([
          { label: 'Filled', value: UNAVAILABLE },
          { label: 'Total fees', value: UNAVAILABLE },
        ]),
      })
    })

    it('marks an expired order as expired, whatever the gateway status', () => {
      const result = section(queuedTx(swapOrderTxInfo({ status: 'open' })), {}, { expired: true })

      expect(result).toMatchObject({
        kind: TypeSectionKind.SWAP_ORDER,
        expired: true,
        rows: expect.arrayContaining([{ label: 'Status', value: { kind: 'text', text: 'Expired', tone: 'warning' } }]),
      })
    })

    it('lists the parts of a TWAP order and no order id', () => {
      const result = section(queuedTx(twapOrderTxInfo({ kind: 'sell', numberOfParts: '4' })))

      expect(result.kind === TypeSectionKind.SWAP_ORDER && result.rows.map(({ label }) => label)).toEqual([
        'Order',
        'Limit price',
        'Expiry',
        'Status',
        'Parts',
        'Via',
        'Filled',
        'Surplus',
        'Total fees',
      ])
      expect(result).toMatchObject({
        rows: expect.arrayContaining([
          { label: 'Order', value: plain('TWAP sell order') },
          { label: 'Parts', value: plain('4') },
        ]),
      })
    })
  })

  describe('batches', () => {
    const batchTo = addressInfo('MultiSendCallOnly')
    const batchTx = (value = '0') => queuedTx({ ...multiSendTxInfo(3), to: batchTo, value })

    it('counts the actions and names the multiSend call', () => {
      const result = section(batchTx(), { details: undefined })

      expect(result).toEqual({
        kind: TypeSectionKind.BATCH,
        summary: '3 actions',
        rows: [
          {
            label: 'Call',
            value: {
              kind: 'code',
              method: 'multiSend',
              target: { address: batchTo.value, name: 'MultiSendCallOnly', logoUri: undefined },
            },
          },
          { label: 'Total value', value: plain('0 ETH') },
        ],
        actions: { state: 'ready', items: [] },
      })
    })

    it('calls multiSend on the contract with its address, name and logo from the gateway', () => {
      const to = {
        value: fakerChecksummedAddress(),
        name: 'Safe: MultiSendCallOnly 1.4.1',
        logoUri: faker.image.url(),
      }

      expect(section(queuedTx({ ...multiSendTxInfo(2), to }))).toMatchObject({
        rows: expect.arrayContaining([
          {
            label: 'Call',
            value: {
              kind: 'code',
              method: 'multiSend',
              target: { address: to.value, name: to.name, logoUri: to.logoUri },
            },
          },
        ]),
      })
    })

    it('still shows the contract address when the gateway has no name for it', () => {
      const to = addressInfo()

      expect(section(queuedTx({ ...multiSendTxInfo(2), to }))).toMatchObject({
        rows: expect.arrayContaining([
          {
            label: 'Call',
            value: { kind: 'code', method: 'multiSend', target: { address: to.value, name: undefined } },
          },
        ]),
      })
    })

    it('says 1 action for a batch of one', () => {
      expect(section(queuedTx(multiSendTxInfo(1)))).toMatchObject({ summary: '1 action' })
    })

    it('shows the total value it sends', () => {
      expect(section(batchTx('2000000000000000000'))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Total value', value: plain('2 ETH') }]),
      })
    })

    it('says the total value is unavailable when the native currency is unknown', () => {
      expect(section(batchTx('2000000000000000000'), {}, { native: undefined })).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Total value', value: UNAVAILABLE }]),
      })
    })

    it('shows a trusted delegate call', () => {
      const details = transactionDetailsBuilder()
        .with({ txData: multiSendData([]) })
        .build()

      expect(section(batchTx(), { details })).toMatchObject({
        rows: expect.arrayContaining([
          { label: 'Operation', value: { kind: 'badge', text: 'Delegate call', variant: 'outline' } },
        ]),
      })
    })

    it('warns about an unexpected delegate call', () => {
      const details = transactionDetailsBuilder()
        .with({ txData: multiSendData([], { trustedDelegateCallTarget: false }) })
        .build()

      expect(section(batchTx(), { details })).toMatchObject({
        rows: expect.arrayContaining([
          { label: 'Operation', value: { kind: 'badge', text: 'Unexpected delegate call', variant: 'warning' } },
        ]),
      })
    })

    it('loads the actions while the details load', () => {
      expect(section(batchTx(), { detailsLoading: true })).toMatchObject({ actions: { state: 'loading' } })
    })

    it('has a load error when the details failed', () => {
      expect(section(batchTx(), { details: undefined }, { detailsError: true })).toMatchObject({
        actions: { state: 'error' },
      })
    })

    it('has no actions when the gateway could not decode them', () => {
      const details = transactionDetailsBuilder()
        .with({ txData: transactionDataBuilder().with({ dataDecoded: null }).build() })
        .build()

      expect(section(batchTx(), { details })).toMatchObject({ actions: { state: 'ready', items: [] } })
    })

    it('lists each decoded call with its method, target, value and parameters', () => {
      const token = randomAddress()
      const recipient = randomAddress()
      const unknown = randomAddress()
      const calls: MultiSend[] = [
        {
          operation: 0,
          value: '0',
          to: token,
          data: '0xa9059cbb',
          dataDecoded: {
            method: 'transfer',
            parameters: [
              { name: 'to', type: 'address', value: recipient },
              { name: 'value', type: 'uint256', value: '1500000' },
            ],
          },
        },
        { operation: 0, value: '1000000000000000000', to: recipient, data: null },
        { operation: 0, value: '0', to: recipient, data: '0x' },
        { operation: 0, value: '0', to: unknown, data: '0x12345678' },
      ]
      const txData = multiSendData(calls, {
        addressInfoIndex: { [token]: { value: token, name: 'USDC', logoUri: 'usdc.png' } },
      })
      const details = transactionDetailsBuilder().with({ txData }).build()

      expect(section(batchTx(), { details })).toMatchObject({
        actions: {
          state: 'ready',
          items: [
            {
              id: '0',
              method: 'transfer',
              to: { address: token, name: 'USDC', logoUri: 'usdc.png' },
              value: plain('0 ETH'),
              parameters: [
                { id: 'parameter-0', label: 'to', value: { kind: 'party', party: { address: recipient } } },
                { id: 'parameter-1', label: 'value', value: { kind: 'mono', text: '1500000' } },
              ],
            },
            {
              id: '1',
              method: 'Native transfer',
              to: { address: recipient, name: undefined },
              value: plain('1 ETH'),
              parameters: [],
            },
            { id: '2', method: 'Native transfer', to: { address: recipient }, value: plain('0 ETH') },
            { id: '3', method: 'Unknown method', to: { address: unknown }, value: plain('0 ETH') },
          ],
        },
      })
    })

    it('names the items of an address[] argument of a call from the address index', () => {
      const owners = [fakerChecksummedAddress(), fakerChecksummedAddress()]
      const calls: MultiSend[] = [
        {
          operation: 0,
          value: '0',
          to: fakerChecksummedAddress(),
          data: '0x12345678',
          dataDecoded: { method: 'addOwners', parameters: [{ name: 'owners', type: 'address[]', value: owners }] },
        },
      ]
      const txData = multiSendData(calls, {
        addressInfoIndex: { [owners[0]]: { value: owners[0], name: 'Alice', logoUri: 'alice.png' } },
      })
      const details = transactionDetailsBuilder().with({ txData }).build()

      expect(section(batchTx(), { details })).toMatchObject({
        actions: {
          state: 'ready',
          items: [
            {
              parameters: [
                {
                  id: 'parameter-0',
                  label: 'owners',
                  value: {
                    kind: 'parties',
                    parties: [{ address: owners[0], name: 'Alice', logoUri: 'alice.png' }, { address: owners[1] }],
                  },
                },
              ],
            },
          ],
        },
      })
    })

    it('says a call value is unavailable when the native currency is unknown', () => {
      const calls: MultiSend[] = [{ operation: 0, value: '1', to: randomAddress(), data: null }]
      const details = transactionDetailsBuilder()
        .with({ txData: multiSendData(calls) })
        .build()

      expect(section(batchTx(), { details }, { native: undefined })).toMatchObject({
        actions: { state: 'ready', items: [{ value: UNAVAILABLE }] },
      })
    })
  })

  describe('contract calls', () => {
    const call = (overrides: Parameters<typeof customTxInfo>[0] = {}) =>
      queuedTx(customTxInfo({ methodName: 'approve', ...overrides }))
    const detailsFor = (txData: Partial<TransactionData>) =>
      transactionDetailsBuilder()
        .with({ txData: transactionDataBuilder().with(txData).build() })
        .build()

    it('says contract verification is not available yet, even for a named contract', () => {
      const details = detailsFor({ to: addressInfo('Uniswap Router') })

      expect(section(call(), { details })).toMatchObject({
        kind: TypeSectionKind.CONTRACT_CALL,
        rows: expect.arrayContaining([{ label: 'Contract verification', value: UNAVAILABLE }]),
      })
      expect(section(call(), { details })).not.toHaveProperty('verified')
    })

    it('shows the method, value and decoded arguments', () => {
      const spender = randomAddress()
      const details = detailsFor({
        dataDecoded: {
          method: 'approve',
          parameters: [
            { name: 'spender', type: 'address', value: spender },
            { name: '', type: 'uint256[]', value: ['1', '2'] },
          ],
        },
      })

      expect(section(call({ value: '500000000000000000' }), { details })).toEqual({
        kind: TypeSectionKind.CONTRACT_CALL,
        rows: [
          { label: 'Method', value: { kind: 'code', method: 'approve' } },
          { label: 'Value', value: plain('0.5 ETH') },
          { label: 'Contract verification', value: UNAVAILABLE },
          { id: 'parameter-0', label: 'spender', value: { kind: 'party', party: { address: spender } } },
          { id: 'parameter-1', label: 'uint256[]', value: { kind: 'mono', text: '[1, 2]' } },
        ],
      })
    })

    it('shows an address argument as a party, named by the gateway when it knows it', () => {
      const spender = fakerChecksummedAddress()
      const details = detailsFor({
        dataDecoded: { method: 'approve', parameters: [{ name: 'spender', type: 'address', value: spender }] },
        addressInfoIndex: { [spender]: { value: spender, name: 'Uniswap Router', logoUri: 'uniswap.png' } },
      })

      expect(section(call(), { details })).toMatchObject({
        rows: expect.arrayContaining([
          {
            id: 'parameter-0',
            label: 'spender',
            value: { kind: 'party', party: { address: spender, name: 'Uniswap Router', logoUri: 'uniswap.png' } },
          },
        ]),
      })
    })

    it('shows each item of an address[] argument as a party', () => {
      const owners = [fakerChecksummedAddress(), fakerChecksummedAddress()]
      const details = detailsFor({
        dataDecoded: { method: 'setup', parameters: [{ name: '_owners', type: 'address[]', value: owners }] },
        addressInfoIndex: { [owners[1]]: { value: owners[1], name: 'Alice' } },
      })

      expect(section(call(), { details })).toMatchObject({
        rows: expect.arrayContaining([
          {
            id: 'parameter-0',
            label: '_owners',
            value: {
              kind: 'parties',
              parties: [{ address: owners[0] }, { address: owners[1], name: 'Alice' }],
            },
          },
        ]),
      })
    })

    it('shows each item of an address[] argument sent as a JSON string as a party', () => {
      const owners = [fakerChecksummedAddress(), fakerChecksummedAddress()]
      const details = detailsFor({
        dataDecoded: {
          method: 'setup',
          parameters: [{ name: '_owners', type: 'address[]', value: JSON.stringify(owners) }],
        },
      })

      expect(section(call(), { details })).toMatchObject({
        rows: expect.arrayContaining([
          {
            id: 'parameter-0',
            label: '_owners',
            value: { kind: 'parties', parties: [{ address: owners[0] }, { address: owners[1] }] },
          },
        ]),
      })
    })

    it('shows each item of a fixed-size address[2] argument as a party', () => {
      const pair = [fakerChecksummedAddress(), fakerChecksummedAddress()]
      const details = detailsFor({
        dataDecoded: { method: 'swap', parameters: [{ name: 'path', type: 'address[2]', value: pair }] },
      })

      expect(section(call(), { details })).toMatchObject({
        rows: expect.arrayContaining([
          {
            id: 'parameter-0',
            label: 'path',
            value: { kind: 'parties', parties: [{ address: pair[0] }, { address: pair[1] }] },
          },
        ]),
      })
    })

    it.each([
      ['a uint256', { name: 'amount', type: 'uint256', value: '1500000' }, '1500000'],
      ['a bool', { name: 'approved', type: 'bool', value: 'true' }, 'true'],
      ['a bytes32', { name: 'salt', type: 'bytes32', value: '0xabcd' }, '0xabcd'],
      ['an empty address[]', { name: '_owners', type: 'address[]', value: [] }, '[]'],
      [
        'a nested address[][]',
        { name: 'routes', type: 'address[][]', value: '[["0x1"],["0x2"]]' },
        '[["0x1"],["0x2"]]',
      ],
    ])('keeps %s argument as text', (_, parameter, text) => {
      const details = detailsFor({ dataDecoded: { method: 'call', parameters: [parameter] } })

      expect(section(call(), { details })).toMatchObject({
        rows: expect.arrayContaining([{ id: 'parameter-0', label: parameter.name, value: { kind: 'mono', text } }]),
      })
    })

    it('shows a zero value as 0, and an unknown native currency as unavailable', () => {
      expect(section(call({ value: '0' }))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Value', value: plain('0 ETH') }]),
      })
      expect(section(call({ value: '1' }), {}, { native: undefined })).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Value', value: UNAVAILABLE }]),
      })
    })

    it('says the method is unknown when the gateway does not name it', () => {
      expect(section(call({ methodName: null }))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Method', value: { kind: 'code', method: 'Unknown method' } }]),
      })
    })

    it('shows the arguments as loading while the details load', () => {
      expect(section(call(), { detailsLoading: true })).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Arguments', value: { kind: 'loading' } }]),
      })
    })

    it('shows the delegate call operation first', () => {
      const details = detailsFor({ operation: 1, trustedDelegateCallTarget: false })

      const result = section(call(), { details })

      expect(result.kind === TypeSectionKind.CONTRACT_CALL && result.rows.slice(0, 2)).toEqual([
        { label: 'Operation', value: { kind: 'badge', text: 'Unexpected delegate call', variant: 'warning' } },
        { label: 'Method', value: { kind: 'code', method: 'approve' } },
      ])
    })
  })
})
