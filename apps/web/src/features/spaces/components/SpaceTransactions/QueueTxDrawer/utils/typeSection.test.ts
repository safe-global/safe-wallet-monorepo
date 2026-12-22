import { faker } from '@faker-js/faker'
import type { MultiSend, Transaction, TransactionData } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import {
  TypeSectionKind,
  type PolicyConfigurations,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { multiSendTxInfo } from '@/tests/builders/dataDecoded'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import {
  createApplyConfigurationTx,
  createRequestConfigurationTx,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { getMultiSendCalls, getOrderPrice, formatOrderSurplus, getOrderStatus, getTypeSection } from './typeSection'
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
  options: {
    expired?: boolean
    detailsError?: boolean
    native?: typeof NATIVE
    configurations?: PolicyConfigurations
  } = {},
) =>
  getTypeSection(drawerSource(tx, sourceOverrides), {
    native: 'native' in options ? options.native : NATIVE,
    expired: options.expired ?? false,
    detailsError: options.detailsError ?? false,
    // Every call configures the guard in these tests, unless it sends no call data
    getPolicyConfigurations:
      options.configurations && ((call) => (call.data === '0x' ? undefined : options.configurations)),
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

describe('getOrderStatus', () => {
  it('names the gateway status', () => {
    expect(getOrderStatus(swapOrderTxInfo({ status: 'fulfilled' }), false)).toEqual({ label: 'Filled' })
  })

  it('says expired in the warning tone, whatever the gateway status', () => {
    expect(getOrderStatus(swapOrderTxInfo({ status: 'fulfilled' }), true)).toEqual({
      label: 'Expired',
      tone: 'warning',
    })
  })

  it('says partly filled for an open buy order that bought some of its amount', () => {
    const order = swapOrderTxInfo({ kind: 'buy', status: 'open', executedBuyAmount: '1000000000' })

    expect(getOrderStatus(order, false)).toEqual({ label: 'Partly filled' })
  })

  it('says expired in the warning tone when the gateway reports the order expired', () => {
    expect(getOrderStatus(twapOrderTxInfo({ status: 'expired' }), false)).toEqual({ label: 'Expired', tone: 'warning' })
  })

  it('says open for an open order whose executed amounts it cannot read', () => {
    expect(getOrderStatus(swapOrderTxInfo({ status: 'open', executedSellAmount: 'n/a' }), false)).toEqual({
      label: 'Open',
    })
  })
})

describe('formatOrderSurplus', () => {
  it('gives a filled sell order the buy tokens it got beyond its minimum', () => {
    const order = swapOrderTxInfo({
      kind: 'sell',
      status: 'fulfilled',
      executedSellAmount: '1000000000000000000',
      executedBuyAmount: '3012500000',
    })

    expect(formatOrderSurplus(order)).toBe('12.5 USDC')
  })

  it('gives a filled buy order the sell tokens it kept below its maximum', () => {
    const order = swapOrderTxInfo({
      kind: 'buy',
      status: 'fulfilled',
      executedSellAmount: '900000000000000000',
      executedBuyAmount: '3000000000',
    })

    expect(formatOrderSurplus(order)).toBe('0.1 WETH')
  })

  it('works out a partly filled order against its limit price', () => {
    const order = twapOrderTxInfo({
      kind: 'sell',
      status: 'open',
      executedSellAmount: '500000000000000000',
      executedBuyAmount: '1520000000',
    })

    expect(formatOrderSurplus(order)).toBe('20 USDC')
  })

  it.each([
    ['an open order that filled nothing', { status: 'open' as const, executedSellAmount: '0', executedBuyAmount: '0' }],
    ['an open order the gateway reports no fill for', { status: 'open' as const }],
    ['a cancelled order', { status: 'cancelled' as const }],
    ['an order of an unknown side', { status: 'fulfilled' as const, kind: 'unknown' as const }],
    ['amounts it cannot read', { status: 'fulfilled' as const, executedSellAmount: '1', executedBuyAmount: 'n/a' }],
    ['a filled order without executed amounts', { status: 'fulfilled' as const }],
    [
      'a filled order with one executed amount missing',
      { status: 'fulfilled' as const, executedBuyAmount: '3000000000' },
    ],
  ])('is undefined for %s', (_, overrides) => {
    expect(formatOrderSurplus(swapOrderTxInfo(overrides))).toBeUndefined()
  })

  it('is a row of the section once the order filled', () => {
    const order = swapOrderTxInfo({
      status: 'fulfilled',
      executedSellAmount: '1000000000000000000',
      executedBuyAmount: '3012500000',
    })

    expect(section(queuedTx(order))).toMatchObject({
      rows: expect.arrayContaining([{ label: 'Surplus', value: plain('12.5 USDC') }]),
    })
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
        status: { label: 'Open' },
        rows: [
          { label: 'Order', value: plain('Market sell order') },
          { label: 'Price', value: plain('1 WETH = 3,000 USDC') },
          { label: 'Expiry', value: plain(formatDateTime(order.validUntil * 1000)) },
          { label: 'Status', value: plain('Open') },
          { label: 'Via', value: plain('CoW Protocol') },
          { label: 'Filled', value: plain('0 WETH → 0 USDC') },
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
      ['unknown', 'Unknown'],
      ['somethingNew', 'Unknown'],
    ])('shows the %s status as %s', (status, label) => {
      const order = swapOrderTxInfo({ status: status as ReturnType<typeof swapOrderTxInfo>['status'] })

      expect(section(queuedTx(order))).toMatchObject({
        status: { label },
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
        status: { label: 'Partly filled' },
        rows: expect.arrayContaining([
          { label: 'Status', value: plain('Partly filled') },
          { label: 'Filled', value: plain('0.5 WETH → 1,500 USDC') },
          { label: 'Surplus', value: plain('0 USDC') },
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
        status: { label: 'Expired', tone: 'warning' },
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

    it('lists each decoded call with its method, target, value and parameters, leaving out a zero value', () => {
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
              value: undefined,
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
            { id: '2', method: 'Native transfer', to: { address: recipient }, value: undefined },
            { id: '3', method: 'Unknown method', to: { address: unknown }, value: undefined },
          ],
        },
      })
    })

    it('gives a decoded call its method to run on the contract, and a plain transfer or undecoded call none', () => {
      const token = randomAddress()
      const calls: MultiSend[] = [
        {
          operation: 0,
          value: '0',
          to: token,
          data: '0x095ea7b3',
          dataDecoded: { method: 'approve', parameters: [] },
        },
        { operation: 0, value: '1000000000000000000', to: randomAddress(), data: null },
        { operation: 0, value: '0', to: randomAddress(), data: '0x12345678' },
      ]
      const details = transactionDetailsBuilder()
        .with({ txData: multiSendData(calls) })
        .build()

      const result = section(batchTx(), { details })

      expect(result).toMatchObject({ actions: { state: 'ready' } })
      const items =
        result.kind === TypeSectionKind.BATCH && result.actions.state === 'ready' ? result.actions.items : []
      expect(items.map((item) => item.call)).toEqual(['approve', undefined, undefined])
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

    describe('transfers', () => {
      const erc20Transfer = (token: string, recipient: string, value = '1500000'): MultiSend => ({
        operation: 0,
        value: '0',
        to: token,
        data: '0xa9059cbb',
        dataDecoded: {
          method: 'transfer',
          parameters: [
            { name: 'to', type: 'address', value: recipient },
            { name: 'value', type: 'uint256', value },
          ],
        },
      })
      const actionsFor = (
        calls: MultiSend[],
        overrides: Partial<TransactionData> = {},
        options: { native?: typeof NATIVE } = {},
      ) =>
        section(
          batchTx(),
          {
            details: transactionDetailsBuilder()
              .with({ txData: multiSendData(calls, overrides) })
              .build(),
          },
          options,
        )

      it('decodes an ERC-20 transfer into its amount, token and named recipient', () => {
        const token = fakerChecksummedAddress()
        const recipient = fakerChecksummedAddress()
        const result = actionsFor([erc20Transfer(token, recipient)], {
          addressInfoIndex: { [recipient]: { value: recipient, name: 'Alice' } },
          tokenInfoIndex: {
            [token]: {
              type: 'ERC20',
              address: token,
              decimals: 6,
              symbol: 'USDC',
              name: 'USD Coin',
              logoUri: 'usdc.png',
            },
          },
        })

        expect(result).toMatchObject({
          actions: {
            items: [
              {
                method: 'transfer',
                transfer: {
                  amount: '1.5 USDC',
                  symbol: 'USDC',
                  logoUri: 'usdc.png',
                  recipient: { address: recipient, name: 'Alice' },
                },
              },
            ],
          },
        })
      })

      it('decodes a native transfer into its amount and recipient', () => {
        const recipient = fakerChecksummedAddress()
        const result = actionsFor([{ operation: 0, value: '1000000000000000000', to: recipient, data: '0x' }])

        expect(result).toMatchObject({
          actions: {
            items: [
              { transfer: { amount: '1 ETH', symbol: 'ETH', recipient: { address: recipient, name: undefined } } },
            ],
          },
        })
      })

      it.each([
        ['a native call with no value', [{ operation: 0, value: '0', to: fakerChecksummedAddress(), data: '0x' }], {}],
        [
          'a call with a native value and call data',
          [{ operation: 0, value: '1000000000000000000', to: fakerChecksummedAddress(), data: '0x12345678' }],
          {},
        ],
        [
          'a native transfer when the native currency is unknown',
          [{ operation: 0, value: '1', to: fakerChecksummedAddress(), data: null }],
          { native: undefined },
        ],
        [
          'an ERC-20 transfer of a token the gateway does not know',
          [erc20Transfer(fakerChecksummedAddress(), fakerChecksummedAddress())],
          {},
        ],
      ] as const)('has no transfer for %s', (_, calls, options) => {
        const result = actionsFor([...calls], {}, options)

        expect(result).toMatchObject({ actions: { items: [{ transfer: undefined }] } })
      })

      it.each([
        ['an ERC-20 transfer', (token: string, recipient: string) => erc20Transfer(token, recipient)],
        [
          'a native transfer',
          (_: string, recipient: string) => ({ operation: 0, value: '1000000000000000000', to: recipient, data: null }),
        ],
      ] as const)('has no transfer for %s made as a delegate call', (_, buildCall) => {
        const token = fakerChecksummedAddress()
        const call: MultiSend = { ...buildCall(token, fakerChecksummedAddress()), operation: 1 }
        const result = actionsFor([call], {
          tokenInfoIndex: {
            [token]: {
              type: 'ERC20',
              address: token,
              decimals: 6,
              symbol: 'USDC',
              name: 'USD Coin',
              logoUri: 'usdc.png',
            },
          },
        })

        expect(result).toMatchObject({ actions: { items: [{ transfer: undefined }] } })
      })

      it('has no transfer for a call to a non-ERC-20 token', () => {
        const token = fakerChecksummedAddress()
        const result = actionsFor([erc20Transfer(token, fakerChecksummedAddress())], {
          tokenInfoIndex: {
            [token]: { type: 'ERC721', address: token, decimals: 0, symbol: 'NFT', name: 'NFT', logoUri: 'nft.png' },
          },
        })

        expect(result).toMatchObject({ actions: { items: [{ transfer: undefined }] } })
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

    it('leaves out the Value row when the call sends a zero value', () => {
      const result = section(call({ value: '0' }))

      expect(result).toMatchObject({ kind: TypeSectionKind.CONTRACT_CALL })
      expect(result).not.toMatchObject({ rows: expect.arrayContaining([expect.objectContaining({ label: 'Value' })]) })
    })

    it('shows a missing value as unavailable', () => {
      expect(section(call({ value: null }))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Value', value: UNAVAILABLE }]),
      })
    })

    it('shows a value it cannot read, or an unknown native currency, as unavailable', () => {
      expect(section(call({ value: 'not-a-number' }))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Value', value: UNAVAILABLE }]),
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
  describe('policy guard calls', () => {
    const GUARD = randomAddress()
    const ROOT = `0x${'ab'.repeat(32)}`
    const CONFIGURATIONS: PolicyConfigurations = {
      state: 'ready',
      transfers: [],
      signerActions: [],
      everythingElse: [],
      otherConfigurations: [],
      removedConfigurations: [],
    }
    const apply = createApplyConfigurationTx(GUARD, [])
    const request = createRequestConfigurationTx(GUARD, ROOT)
    const decoded = (method: string, name: string, value: string) => ({
      method,
      parameters: [{ name, type: name === 'configureRoot' ? 'bytes32' : 'tuple[]', value }],
    })
    const contractCall = (data: string, method: string, name: string, value: string) =>
      section(
        queuedTx(customTxInfo({ methodName: method })),
        {
          details: transactionDetailsBuilder()
            .with({
              txData: transactionDataBuilder()
                .with({ to: { value: GUARD }, hexData: data, operation: 0, dataDecoded: decoded(method, name, value) })
                .build(),
            })
            .build(),
        },
        { configurations: CONFIGURATIONS },
      )

    it('shows the configurations of a configuring call in place of the configurations argument they decode', () => {
      expect(contractCall(apply.data, 'applyConfiguration', 'configurations', '[]')).toEqual({
        kind: TypeSectionKind.CONTRACT_CALL,
        rows: [{ label: 'Method', value: { kind: 'code', method: 'applyConfiguration' } }],
        policyConfigurations: CONFIGURATIONS,
      })
    })

    it('keeps the root of a request beside its configurations', () => {
      expect(contractCall(request.data, 'requestConfiguration', 'configureRoot', ROOT)).toEqual({
        kind: TypeSectionKind.CONTRACT_CALL,
        rows: [
          { label: 'Method', value: { kind: 'code', method: 'requestConfiguration' } },
          { id: 'parameter-0', label: 'configureRoot', value: { kind: 'mono', text: ROOT } },
        ],
        policyConfigurations: CONFIGURATIONS,
      })
    })

    it('gives the guard call of a batch its configurations and leaves the other calls as they are', () => {
      const other: MultiSend = { operation: 0, value: '0', to: randomAddress(), data: null }
      const guardCall: MultiSend = {
        operation: 0,
        value: '0',
        to: GUARD,
        data: apply.data,
        dataDecoded: decoded('applyConfiguration', 'configurations', '[]'),
      }
      const details = transactionDetailsBuilder()
        .with({ txData: multiSendData([other, guardCall]) })
        .build()

      const result = section(queuedTx(multiSendTxInfo(2)), { details }, { configurations: CONFIGURATIONS })

      expect(result.kind === TypeSectionKind.BATCH && result.actions).toMatchObject({
        state: 'ready',
        items: [
          { method: 'Native transfer', policyConfigurations: undefined },
          { method: 'applyConfiguration', parameters: [], policyConfigurations: CONFIGURATIONS },
        ],
      })
    })
  })
})
