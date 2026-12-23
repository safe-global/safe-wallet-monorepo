import { faker } from '@faker-js/faker'
import type { MultiSend, Transaction, TransactionData } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { TypeSectionKind } from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { UNLIMITED_APPROVAL_AMOUNT } from '@safe-global/utils/utils/tokens'
import { multiSendTxInfo } from '@/tests/builders/dataDecoded'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { getMultiSendCalls, getOrderPriceRow, formatOrderSurplus, getOrderStatus, getTypeSection } from './typeSection'
import {
  addressInfo,
  approveHashTxInfo,
  bridgeTxInfo,
  customTxInfo,
  lifiSwapTxInfo,
  drawerSource,
  NATIVE,
  queuedTx,
  randomAddress,
  swapOrderTxInfo,
  transferTxInfo,
  twapOrderTxInfo,
  migrateTxInfo,
  orderAppData,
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

describe('getOrderPriceRow', () => {
  it('gives the limit price of one buy token in sell tokens, the way the Safe level reads it', () => {
    expect(getOrderPriceRow(swapOrderTxInfo())).toEqual({
      label: 'Limit price',
      value: { kind: 'text', text: '1 USDC = 0.00033 WETH', tone: undefined },
    })
  })

  it('is undefined when the sell amount is zero', () => {
    expect(getOrderPriceRow(swapOrderTxInfo({ sellAmount: '0' }))).toBeUndefined()
  })

  it('is undefined when the buy amount is zero', () => {
    expect(getOrderPriceRow(swapOrderTxInfo({ buyAmount: '0' }))).toBeUndefined()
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

    expect(getOrderStatus(order, false)).toEqual({ label: 'Partially filled' })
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
    const labels = (result: ReturnType<typeof section>) =>
      result.kind === TypeSectionKind.SWAP_ORDER ? result.rows.map(({ label }) => label) : []

    it('lists the details of a market sell order waiting for execution, as the Safe level does', () => {
      const order = swapOrderTxInfo({
        kind: 'sell',
        fullAppData: orderAppData('market'),
        status: 'presignaturePending',
        validUntil: Math.floor(Date.now() / 1000) + 3 * 24 * 60 * 60,
        ...filled,
      })

      expect(section(queuedTx(order))).toEqual({
        kind: TypeSectionKind.SWAP_ORDER,
        status: { label: 'Execution needed' },
        rows: [
          { label: 'Order', value: plain('Market sell order') },
          { label: 'Limit price', value: plain('1 USDC = 0.00033 WETH') },
          {
            label: 'Expiry',
            value: plain(`in 3 days (${formatDateTime(order.validUntil * 1000)})`),
          },
          { label: 'Status', value: plain('Execution needed') },
          { label: 'Via', value: plain('CoW Protocol') },
          {
            label: 'Order ID',
            value: { kind: 'mono', text: order.uid.replace('0x', '').slice(0, 8), href: order.explorerUrl },
          },
        ],
      })
    })

    it('calls a swap a market order even when the API class says limit', () => {
      const result = section(queuedTx(swapOrderTxInfo({ orderClass: 'limit', fullAppData: orderAppData('market') })))

      expect(labels(result)).not.toContain('Filled')
      expect(result).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Order', value: plain('Market sell order') }]),
      })
    })

    it('shows how much of a limit order has filled, and no fees', () => {
      const order = swapOrderTxInfo({
        kind: 'sell',
        fullAppData: orderAppData('limit'),
        status: 'open',
        executedSellAmount: '250000000000000000',
        executedBuyAmount: '750000000',
        executedFee: '1000',
      })

      expect(section(queuedTx(order))).toMatchObject({
        status: { label: 'Partially filled' },
        rows: expect.arrayContaining([
          { label: 'Filled', value: { kind: 'progress', percent: 25, text: '25% · 0.25 WETH sold' } },
        ]),
      })
      expect(labels(section(queuedTx(order)))).not.toContain('Total fees')
    })

    it('counts what a limit buy order has bought', () => {
      const order = swapOrderTxInfo({
        kind: 'buy',
        fullAppData: orderAppData('limit'),
        executedSellAmount: '0',
        executedBuyAmount: '0',
      })

      expect(section(queuedTx(order))).toMatchObject({
        rows: expect.arrayContaining([
          { label: 'Filled', value: { kind: 'progress', percent: 0, text: '0% · 0 USDC bought' } },
        ]),
      })
    })

    it('shows the execution price of a filled order', () => {
      const order = swapOrderTxInfo({
        status: 'fulfilled',
        executedSellAmount: '1000000000000000000',
        executedBuyAmount: '3100000000',
      })

      expect(section(queuedTx(order))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Execution price', value: plain('1 USDC = 0.00032 WETH') }]),
      })
    })

    it('says an order of an unknown side is an order of its class', () => {
      const result = section(queuedTx(swapOrderTxInfo({ fullAppData: orderAppData('market'), kind: 'unknown' })))

      expect(result).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Order', value: plain('Market order') }]),
      })
    })

    it('leaves out the price when an amount is zero', () => {
      expect(labels(section(queuedTx(swapOrderTxInfo({ buyAmount: '0' }))))).not.toContain('Limit price')
    })

    it('shows only the date of an expiry that has passed', () => {
      const order = swapOrderTxInfo({ validUntil: Math.floor(Date.now() / 1000) - 60 })

      expect(section(queuedTx(order))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Expiry', value: plain(formatDateTime(order.validUntil * 1000)) }]),
      })
    })

    it.each([
      ['presignaturePending', 'Execution needed'],
      ['open', 'Open'],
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

    it('says the fill is unavailable when the order leaves it out', () => {
      const order = twapOrderTxInfo({ executedSellAmount: null, executedBuyAmount: null, executedFee: null })

      expect(section(queuedTx(order))).toMatchObject({
        rows: expect.arrayContaining([{ label: 'Filled', value: UNAVAILABLE }]),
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

    it('lists the parts of a TWAP order and how long each runs, with no order id', () => {
      const result = section(
        queuedTx(
          twapOrderTxInfo({
            kind: 'sell',
            numberOfParts: '4',
            timeBetweenParts: 1800,
            partSellAmount: '2500000000000000000',
            minPartLimit: '4716090',
          }),
        ),
      )

      expect(labels(result)).toEqual([
        'Order',
        'Limit price',
        'Expiry',
        'Status',
        'Parts',
        'Sell per part',
        'Buy per part',
        'Part duration',
        'Via',
        'Filled',
      ])
      expect(result).toMatchObject({
        rows: expect.arrayContaining([
          { label: 'Order', value: plain('TWAP sell order') },
          { label: 'Parts', value: plain('4') },
          { label: 'Sell per part', value: plain('2.5 WETH') },
          { label: 'Buy per part', value: plain('at least 4.71609 USDC') },
          { label: 'Part duration', value: plain('30 minutes') },
        ]),
      })
    })
  })

  describe('swap and bridge actions', () => {
    const token = fakerChecksummedAddress()
    const spender = fakerChecksummedAddress()
    const settlement = fakerChecksummedAddress()
    const approve = (amount: string): MultiSend => ({
      operation: 0,
      value: '0',
      to: token,
      data: '0x095ea7b3',
      dataDecoded: {
        method: 'approve',
        parameters: [
          { name: 'spender', type: 'address', value: spender },
          { name: 'amount', type: 'uint256', value: amount },
        ],
      },
    })
    const orderCall: MultiSend = {
      operation: 0,
      value: '0',
      to: settlement,
      data: '0xec6cb13f',
      dataDecoded: { method: 'setPreSignature', parameters: [] },
    }
    const SAFE_TOKEN = {
      type: 'ERC20' as const,
      address: token,
      decimals: 18,
      symbol: 'SAFE',
      name: 'Safe',
      logoUri: 'safe.png',
    }
    const withCalls = (calls: MultiSend[], overrides: Partial<TransactionData> = {}) => ({
      details: transactionDetailsBuilder()
        .with({ txData: multiSendData(calls, { tokenInfoIndex: { [token]: SAFE_TOKEN }, ...overrides }) })
        .build(),
    })
    const singleCall = {
      details: transactionDetailsBuilder()
        .with({
          txData: transactionDataBuilder()
            .with({ dataDecoded: { method: 'setPreSignature', parameters: [] } })
            .build(),
        })
        .build(),
    }

    it("lists a swap order's approval and order call, with who may spend how much", () => {
      const result = section(queuedTx(swapOrderTxInfo()), withCalls([approve('10000000000000000000'), orderCall]))

      expect(result).toMatchObject({
        kind: TypeSectionKind.SWAP_ORDER,
        actions: {
          state: 'ready',
          items: [
            { method: 'approve', approval: { amount: '10 SAFE', logoUri: 'safe.png', spender: { address: spender } } },
            { method: 'setPreSignature', call: 'setPreSignature', approval: undefined },
          ],
        },
      })
    })

    it('calls an approval of the maximum amount unlimited', () => {
      const result = section(queuedTx(twapOrderTxInfo()), withCalls([approve(UNLIMITED_APPROVAL_AMOUNT.toString())]))

      expect(result).toMatchObject({
        actions: { items: [{ approval: { amount: 'Unlimited SAFE' } }] },
      })
    })

    it("names only the method of an approval of a token the gateway doesn't know", () => {
      const result = section(queuedTx(swapOrderTxInfo()), withCalls([approve('1')], { tokenInfoIndex: {} }))

      expect(result).toMatchObject({ actions: { items: [{ method: 'approve', approval: undefined }] } })
    })

    it('lists no actions for an order that is a single call', () => {
      expect(section(queuedTx(swapOrderTxInfo()), singleCall)).not.toHaveProperty('actions')
    })

    it("shows the order's actions loading, and failing, with its details", () => {
      expect(section(queuedTx(swapOrderTxInfo()), { detailsLoading: true })).toMatchObject({
        actions: { state: 'loading' },
      })
      expect(section(queuedTx(swapOrderTxInfo()), { details: undefined }, { detailsError: true })).toMatchObject({
        actions: { state: 'error' },
      })
    })

    it.each([
      ['LI.FI swap', lifiSwapTxInfo(), 'Swap'],
      ['bridge', bridgeTxInfo('137'), 'Bridge'],
    ])('gives a %s that is a batch a section with its actions', (_, txInfo, title) => {
      const result = section(queuedTx(txInfo), withCalls([approve('5000000000000000000'), orderCall]))

      expect(result).toMatchObject({
        kind: TypeSectionKind.BATCH,
        title,
        summary: '2 actions',
        rows: expect.arrayContaining([expect.objectContaining({ label: 'Fees' })]),
        actions: { state: 'ready', items: [{ approval: { amount: '5 SAFE' } }, { method: 'setPreSignature' }] },
      })
    })

    it('gives a LI.FI swap that is a single call its details, with no actions', () => {
      const result = section(queuedTx(lifiSwapTxInfo()), singleCall)

      expect(result).toMatchObject({ kind: TypeSectionKind.BATCH, title: 'Swap', summary: '' })
      expect(result).not.toHaveProperty('actions')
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
        result.kind === TypeSectionKind.BATCH && result.actions?.state === 'ready' ? result.actions.items : []
      expect(items.map((item) => item.call)).toEqual(['approve', undefined, undefined])
    })

    it('marks an action that delegate calls, trusting only the L2 migration contract', () => {
      const calls: MultiSend[] = [
        { operation: 1, value: '0', to: randomAddress(), data: '0x12345678' },
        { operation: 1, value: '0', to: migrateTxInfo().to.value, data: '0x12345678' },
        { operation: 0, value: '0', to: randomAddress(), data: '0x12345678' },
      ]
      const details = transactionDetailsBuilder()
        .with({ txData: multiSendData(calls) })
        .build()

      const result = section(batchTx(), { details })

      const items =
        result.kind === TypeSectionKind.BATCH && result.actions?.state === 'ready' ? result.actions.items : []
      expect(items.map((item) => item.parameters.find((row) => row.label === 'Operation')?.value)).toEqual([
        { kind: 'badge', text: 'Unexpected delegate call', variant: 'warning' },
        { kind: 'badge', text: 'Delegate call', variant: 'outline' },
        undefined,
      ])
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
          {
            id: 'parameter-0',
            label: 'spender',
            hint: 'address',
            value: { kind: 'party', party: { address: spender } },
          },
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
            hint: 'address',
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
            hint: 'address[]',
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
            hint: 'address[]',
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
            hint: 'address[2]',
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
        rows: expect.arrayContaining([
          { id: 'parameter-0', label: parameter.name, hint: parameter.type, value: { kind: 'mono', text } },
        ]),
      })
    })

    it('tags an address argument that is this Safe', () => {
      const safeAddress = fakerChecksummedAddress()
      const details = detailsFor({
        dataDecoded: { method: 'approve', parameters: [{ name: 'spender', type: 'address', value: safeAddress }] },
      })

      expect(section(call(), { details, safeAddress })).toMatchObject({
        rows: expect.arrayContaining([
          expect.objectContaining({ value: { kind: 'party', party: { address: safeAddress }, tag: 'This Safe' } }),
        ]),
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
})
