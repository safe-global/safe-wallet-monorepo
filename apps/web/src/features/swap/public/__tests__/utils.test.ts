import type { SwapOrderTransactionInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { DataDecoded, TwapOrderTransactionInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { OnTradeParamsPayload } from '@cowprotocol/events'
import type { OrderTransactionInfo } from '@safe-global/store/gateway/types'
import { UiOrderType } from '@safe-global/utils/features/swap/types'
import {
  getExecutionPrice,
  getFilledPercentage,
  getLimitPrice,
  getOrderSurplus,
  getPartiallyFilledSurplus,
  getSurplusPrice,
  isOrderPartiallyFilled,
  isSettingTwapFallbackHandler,
  parseCowTradeParams,
  TWAP_FALLBACK_HANDLER,
} from '../utils'

describe('Swap helpers', () => {
  test('sellAmount bigger than buyAmount', () => {
    const mockOrder = {
      executedSellAmount: '100000000000000000000', // 100 tokens
      executedBuyAmount: '50000000000000000000', // 50 tokens
      buyToken: { decimals: 18 },
      sellToken: { decimals: 18 },
      sellAmount: '100000000000000000000',
      buyAmount: '50000000000000000000',
    } as unknown as SwapOrderTransactionInfo

    const executionPrice = getExecutionPrice(mockOrder)
    const limitPrice = getLimitPrice(mockOrder)
    const surplusPrice = getSurplusPrice(mockOrder)

    expect(executionPrice).toBe(2)
    expect(limitPrice).toBe(2)
    expect(surplusPrice).toBe(0)
  })

  test('sellAmount smaller than buyAmount', () => {
    const mockOrder = {
      executedSellAmount: '50000000000000000000', // 50 tokens
      executedBuyAmount: '100000000000000000000', // 100 tokens
      buyToken: { decimals: 18 },
      sellToken: { decimals: 18 },
      sellAmount: '50000000000000000000',
      buyAmount: '100000000000000000000',
    } as unknown as SwapOrderTransactionInfo

    const executionPrice = getExecutionPrice(mockOrder)
    const limitPrice = getLimitPrice(mockOrder)
    const surplusPrice = getSurplusPrice(mockOrder)

    expect(executionPrice).toBe(0.5)
    expect(limitPrice).toBe(0.5)
    expect(surplusPrice).toBe(0)
  })

  test('buyToken has more decimals than sellToken', () => {
    const mockOrder = {
      executedSellAmount: '10000000000', // 100 tokens
      executedBuyAmount: '50000000000000000000', // 50 tokens
      buyToken: { decimals: 18 },
      sellToken: { decimals: 8 },
      sellAmount: '10000000000',
      buyAmount: '50000000000000000000',
    } as unknown as SwapOrderTransactionInfo

    const executionPrice = getExecutionPrice(mockOrder)
    const limitPrice = getLimitPrice(mockOrder)
    const surplusPrice = getSurplusPrice(mockOrder)

    expect(executionPrice).toBe(2)
    expect(limitPrice).toBe(2)
    expect(surplusPrice).toBe(0)
  })

  test('sellToken has more decimals than buyToken', () => {
    const mockOrder = {
      executedSellAmount: '100000000000000000000', // 100 tokens
      executedBuyAmount: '5000000000', // 50 tokens
      buyToken: { decimals: 8 },
      sellToken: { decimals: 18 },
      sellAmount: '100000000000000000000',
      buyAmount: '5000000000',
    } as unknown as SwapOrderTransactionInfo

    const executionPrice = getExecutionPrice(mockOrder)
    const limitPrice = getLimitPrice(mockOrder)
    const surplusPrice = getSurplusPrice(mockOrder)

    expect(executionPrice).toBe(2)
    expect(limitPrice).toBe(2)
    expect(surplusPrice).toBe(0)
  })

  test('twap order with unknown executed sell and buy amounts', () => {
    const mockOrder = {
      executedSellAmount: null,
      executedBuyAmount: null,
      buyToken: { decimals: 8 },
      sellToken: { decimals: 18 },
      sellAmount: '100000000000000000000',
      buyAmount: '5000000000',
    } as unknown as TwapOrderTransactionInfo

    const executionPrice = getExecutionPrice(mockOrder)
    const limitPrice = getLimitPrice(mockOrder)
    const surplusPrice = getSurplusPrice(mockOrder)

    expect(executionPrice).toBe(0)
    expect(limitPrice).toBe(2)
    expect(surplusPrice).toBe(0)
  })

  describe('getFilledPercentage', () => {
    it('returns 0 if no amount was executed', () => {
      const mockOrder = {
        executedSellAmount: '0',
        executedBuyAmount: '0',
        buyToken: { decimals: 8 },
        sellToken: { decimals: 18 },
        sellAmount: '100000000000000000000',
        buyAmount: '5000000000',
      } as unknown as SwapOrderTransactionInfo

      const result = getFilledPercentage(mockOrder)

      expect(result).toEqual('0')
    })

    it('returns the percentage for buy orders', () => {
      const mockOrder = {
        executedSellAmount: '10000000000000000000',
        executedBuyAmount: '50000000',
        buyToken: { decimals: 8 },
        sellToken: { decimals: 18 },
        sellAmount: '100000000000000000000',
        buyAmount: '5000000000',
        kind: 'buy',
      } as unknown as SwapOrderTransactionInfo

      const result = getFilledPercentage(mockOrder)

      expect(result).toEqual('1')
    })

    it('returns the percentage for sell orders', () => {
      const mockOrder = {
        executedSellAmount: '10000000000000000000',
        executedBuyAmount: '50000000',
        buyToken: { decimals: 8 },
        sellToken: { decimals: 18 },
        sellAmount: '100000000000000000000',
        buyAmount: '5000000000',
        kind: 'sell',
      } as unknown as SwapOrderTransactionInfo

      const result = getFilledPercentage(mockOrder)

      expect(result).toEqual('10')
    })

    it('returns 0 if the executed amount is below 1%', () => {
      const mockOrder = {
        executedSellAmount: '10000000000000000000',
        executedBuyAmount: '50',
        buyToken: { decimals: 8 },
        sellToken: { decimals: 18 },
        sellAmount: '100000000000000000000',
        buyAmount: '5000000000',
        kind: 'buy',
      } as unknown as SwapOrderTransactionInfo

      const result = getFilledPercentage(mockOrder)

      expect(result).toEqual('0')
    })

    it('returns the surplus amount for buy orders', () => {
      const mockOrder = {
        executedSellAmount: '10000000000000000000', //10
        executedBuyAmount: '50',
        buyToken: { decimals: 8 },
        sellToken: { decimals: 18 },
        sellAmount: '15000000000000000000', //15
        buyAmount: '5000000000',
        kind: 'buy',
      } as unknown as SwapOrderTransactionInfo

      const result = getSurplusPrice(mockOrder)

      expect(result).toEqual(5)
    })

    it('returns the surplus amount for sell orders', () => {
      const mockOrder = {
        executedSellAmount: '100000000000000000000',
        executedBuyAmount: '10000000000', //100
        buyToken: { decimals: 8 },
        sellToken: { decimals: 18 },
        sellAmount: '100000000000000000000',
        buyAmount: '5000000000', //50
        kind: 'sell',
      } as unknown as SwapOrderTransactionInfo

      const result = getSurplusPrice(mockOrder)

      expect(result).toEqual(50)
    })
  })

  describe('isOrderPartiallyFilled', () => {
    it('returns true if a buy order is partially filled', () => {
      const mockOrder = {
        executedBuyAmount: '10',
        buyAmount: '100000000000000000000', // 100 tokens
        executedSellAmount: '50000000000000000000', // 50 tokens
        sellAmount: '100000000000000000000', // 100 tokens
        kind: 'buy',
      } as unknown as SwapOrderTransactionInfo

      const result = isOrderPartiallyFilled(mockOrder)

      expect(result).toBe(true)
    })

    it('returns false if a buy order is not fully filled or fully filled', () => {
      const mockOrder = {
        executedBuyAmount: '0',
        buyAmount: '100000000000000000000', // 100 tokens
        executedSellAmount: '100000000000000000000', // 100 tokens
        sellAmount: '100000000000000000000', // 100 tokens
        kind: 'buy',
      } as unknown as SwapOrderTransactionInfo

      const result = isOrderPartiallyFilled(mockOrder)

      expect(result).toBe(false)

      const result1 = isOrderPartiallyFilled({
        ...mockOrder,
        executedBuyAmount: '100000000000000000000', // 100 tokens
      })
      expect(result1).toBe(false)
    })

    it('returns true if a sell order is partially filled', () => {
      const mockOrder = {
        sellAmount: '100000000000000000000',
        executedSellAmount: '10',
        executedBuyAmount: '50000000000000000000', // 50 tokens
        buyAmount: '100000000000000000000', // 100 tokens
        kind: 'sell',
      } as unknown as SwapOrderTransactionInfo

      const result = isOrderPartiallyFilled(mockOrder)

      expect(result).toBe(true)
    })

    it('returns false if a sell order is not fully filled or fully filled', () => {
      const mockOrder = {
        sellAmount: '100000000000000000000',
        executedSellAmount: '0',
        executedBuyAmount: '100000000000000000000', // 100 tokens
        buyAmount: '100000000000000000000', // 100 tokens
        kind: 'sell',
      } as unknown as SwapOrderTransactionInfo

      const result = isOrderPartiallyFilled(mockOrder)

      expect(result).toBe(false)

      const result1 = isOrderPartiallyFilled({
        ...mockOrder,
        executedSellAmount: '100000000000000000000', // 100 tokens
      })

      expect(result1).toBe(false)
    })
  })
  describe('getPartiallyFilledSurplusPrice', () => {
    it('returns 0 for partially filled sell order with no surplus', () => {
      const mockOrder = {
        sellAmount: '100000000000000000000', // 100 tokens
        executedSellAmount: '50000000000000000000', // 50 tokens
        executedBuyAmount: '50000000000000000000', // 50 tokens
        buyAmount: '100000000000000000000', // 100 tokens
        kind: 'sell',
        buyToken: { decimals: 18 },
        sellToken: { decimals: 18 },
      } as unknown as SwapOrderTransactionInfo

      const result = getPartiallyFilledSurplus(mockOrder)

      expect(result).toEqual(0)
    })
    it('returns 0 for partially filled buy order with no surplus', () => {
      const mockOrder = {
        sellAmount: '100000000000000000000', // 100 tokens
        executedSellAmount: '50000000000000000000', // 50 tokens
        executedBuyAmount: '50000000000000000000', // 50 tokens
        buyAmount: '100000000000000000000', // 100 tokens
        kind: 'buy',
        buyToken: { decimals: 18 },
        sellToken: { decimals: 18 },
      } as unknown as SwapOrderTransactionInfo

      const result = getPartiallyFilledSurplus(mockOrder)

      expect(result).toEqual(0)
    })
    it('returns surplus for partially filled sell orders', () => {
      const mockOrder = {
        sellAmount: '100000000000000000000', // 100 tokens
        executedSellAmount: '50000000000000000000', // 50 tokens
        executedBuyAmount: '55000000000000000000', // 55 tokens
        buyAmount: '100000000000000000000', // 100 tokens
        kind: 'sell',
        buyToken: { decimals: 18 },
        sellToken: { decimals: 18 },
      } as unknown as SwapOrderTransactionInfo

      const result = getPartiallyFilledSurplus(mockOrder)
      expect(result).toEqual(5)
    })
    it('returns surplus for partially filled buy orders', () => {
      const mockOrder = {
        sellAmount: '100000000000000000000', // 100 tokens
        executedSellAmount: '45000000000000000000', // 50 tokens
        executedBuyAmount: '50000000000000000000', // 55 tokens
        buyAmount: '100000000000000000000', // 100 tokens
        kind: 'buy',
        buyToken: { decimals: 18 },
        sellToken: { decimals: 18 },
      } as unknown as SwapOrderTransactionInfo

      const result = getPartiallyFilledSurplus(mockOrder)

      expect(result).toEqual(5)
    })
  })

  describe('getOrderSurplus', () => {
    const order = (overrides: Partial<OrderTransactionInfo>) =>
      ({
        status: 'fulfilled',
        kind: 'sell',
        sellAmount: '1000000000000000000',
        buyAmount: '3000000000',
        executedSellAmount: '1000000000000000000',
        executedBuyAmount: '3012500000',
        sellToken: { decimals: 18, symbol: 'WETH' },
        buyToken: { decimals: 6, symbol: 'USDC' },
        ...overrides,
      }) as OrderTransactionInfo

    it('gives a filled sell order its surplus in the buy token', () => {
      expect(getOrderSurplus(order({}))).toEqual({ amount: 12.5, token: expect.objectContaining({ symbol: 'USDC' }) })
    })

    it('gives a filled buy order its surplus in the sell token', () => {
      const result = getOrderSurplus(
        order({ kind: 'buy', executedSellAmount: '900000000000000000', executedBuyAmount: '3000000000' }),
      )

      expect(result?.token.symbol).toBe('WETH')
      expect(result?.amount).toBeCloseTo(0.1)
    })

    it('works out a partly filled order against its limit price', () => {
      const result = getOrderSurplus(
        order({ status: 'open', executedSellAmount: '500000000000000000', executedBuyAmount: '1520000000' }),
      )

      expect(result?.amount).toBeCloseTo(20)
    })

    it.each([
      ['an open order with no fill', { status: 'open' as const, executedSellAmount: '0', executedBuyAmount: '0' }],
      ['a filled order without executed amounts', { executedSellAmount: null, executedBuyAmount: null }],
      ['a filled order missing its executed buy amount', { executedBuyAmount: null }],
      ['an order of an unknown side', { kind: 'unknown' as const }],
    ])('is undefined for %s', (_, overrides) => {
      expect(getOrderSurplus(order(overrides))).toBeUndefined()
    })
  })

  describe('isSettingTwapFallbackHandler', () => {
    it('should return true when handler is TWAP_FALLBACK_HANDLER', () => {
      const decodedData = {
        parameters: [
          {
            valueDecoded: [
              {
                dataDecoded: {
                  method: 'setFallbackHandler',
                  parameters: [{ name: 'handler', value: TWAP_FALLBACK_HANDLER }],
                },
              },
            ],
          },
        ],
      } as unknown as DataDecoded
      expect(isSettingTwapFallbackHandler(decodedData)).toBe(true)
    })

    it('should return false when handler is not TWAP_FALLBACK_HANDLER', () => {
      const decodedData = {
        parameters: [
          {
            valueDecoded: [
              {
                dataDecoded: {
                  method: 'setFallbackHandler',
                  parameters: [{ name: 'handler', value: '0xDifferentHandler' }],
                },
              },
            ],
          },
        ],
      } as unknown as DataDecoded
      expect(isSettingTwapFallbackHandler(decodedData)).toBe(false)
    })

    it('should return false when method is not setFallbackHandler', () => {
      const decodedData = {
        parameters: [
          {
            valueDecoded: [
              {
                dataDecoded: {
                  method: 'differentMethod',
                  parameters: [{ name: 'handler', value: TWAP_FALLBACK_HANDLER }],
                },
              },
            ],
          },
        ],
      } as unknown as DataDecoded
      expect(isSettingTwapFallbackHandler(decodedData)).toBe(false)
    })

    it('should return false when parameters are missing', () => {
      const decodedData = {} as unknown as DataDecoded
      expect(isSettingTwapFallbackHandler(decodedData)).toBe(false)
    })

    it('should return false when valueDecoded is missing', () => {
      const decodedData = {
        parameters: [
          {
            valueDecoded: null,
          },
        ],
      } as unknown as DataDecoded
      expect(isSettingTwapFallbackHandler(decodedData)).toBe(false)
    })

    it('should return false when dataDecoded is missing', () => {
      const decodedData = {
        parameters: [
          {
            valueDecoded: [
              {
                dataDecoded: null,
              },
            ],
          },
        ],
      } as unknown as DataDecoded
      expect(isSettingTwapFallbackHandler(decodedData)).toBe(false)
    })
  })

  describe('parseCowTradeParams', () => {
    const makePayload = (params: Record<string, unknown>) =>
      ({ orderType: 'SWAP', ...params }) as unknown as OnTradeParamsPayload

    it('maps known CoW order types to the local UiOrderType', () => {
      expect(parseCowTradeParams(makePayload({ orderType: 'SWAP' })).uiOrderType).toBe(UiOrderType.SWAP)
      expect(parseCowTradeParams(makePayload({ orderType: 'LIMIT' })).uiOrderType).toBe(UiOrderType.LIMIT)
      expect(parseCowTradeParams(makePayload({ orderType: 'TWAP' })).uiOrderType).toBe(UiOrderType.TWAP)
    })

    it('does not silently reset LIMIT/TWAP to SWAP', () => {
      expect(parseCowTradeParams(makePayload({ orderType: 'LIMIT' })).uiOrderType).not.toBe(UiOrderType.SWAP)
      expect(parseCowTradeParams(makePayload({ orderType: 'TWAP' })).uiOrderType).not.toBe(UiOrderType.SWAP)
    })

    it('falls back to SWAP for order types we do not model (HOOKS, YIELD, unknown)', () => {
      expect(parseCowTradeParams(makePayload({ orderType: 'HOOKS' })).uiOrderType).toBe(UiOrderType.SWAP)
      expect(parseCowTradeParams(makePayload({ orderType: 'YIELD' })).uiOrderType).toBe(UiOrderType.SWAP)
      expect(parseCowTradeParams(makePayload({ orderType: 'SOMETHING_NEW' })).uiOrderType).toBe(UiOrderType.SWAP)
    })

    it('extracts sell/buy token addresses', () => {
      const result = parseCowTradeParams(
        makePayload({ sellToken: { address: '0xSell' }, buyToken: { address: '0xBuy' } }),
      )
      expect(result.sellAsset).toBe('0xSell')
      expect(result.buyAsset).toBe('0xBuy')
    })

    it('normalizes missing tokens/addresses to an empty string rather than undefined', () => {
      expect(parseCowTradeParams(makePayload({})).sellAsset).toBe('')
      expect(parseCowTradeParams(makePayload({})).buyAsset).toBe('')
      expect(parseCowTradeParams(makePayload({ sellToken: {} })).sellAsset).toBe('')
    })
  })
})
