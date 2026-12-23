import { faker } from '@faker-js/faker'
import { getExtensibleFallbackHandlerDeployment } from '@safe-global/safe-deployments'
import { TWAP_FALLBACK_HANDLER } from '@/features/swap/public/utils'
import {
  getDefaultFallbackHandlerAddress,
  getTokenCallbackHandlerAddress,
  isCustomFallbackHandler,
  isTokenCallbackHandler,
  isUnknownFallbackHandler,
} from '../fallbackHandlers'

const TOKEN_CALLBACK_HANDLER = '0x54e86d004d71a8D2112ec75FaCE57D730b0433F3'

describe('getTokenCallbackHandlerAddress', () => {
  it('should return the 1.5.0 TokenCallbackHandler, when the chain is Ethereum', () => {
    expect(getTokenCallbackHandlerAddress('1')).toBe(TOKEN_CALLBACK_HANDLER)
  })

  it('should return the 1.5.0 TokenCallbackHandler, when the chain is Polygon', () => {
    expect(getTokenCallbackHandlerAddress('137')).toBe(TOKEN_CALLBACK_HANDLER)
  })

  it('should return the 1.5.0 TokenCallbackHandler, when the chain is Sepolia', () => {
    expect(getTokenCallbackHandlerAddress('11155111')).toBe(TOKEN_CALLBACK_HANDLER)
  })

  it('should return nothing, when the chain has no deployment', () => {
    expect(getTokenCallbackHandlerAddress('100000000000')).toBeUndefined()
  })
})

describe('isTokenCallbackHandler', () => {
  it('should be true, when the address is the TokenCallbackHandler in any case', () => {
    expect(isTokenCallbackHandler('11155111', TOKEN_CALLBACK_HANDLER.toLowerCase())).toBe(true)
  })

  it('should be false, when the address is another handler', () => {
    expect(isTokenCallbackHandler('11155111', faker.finance.ethereumAddress())).toBe(false)
  })

  it('should be false, when the Safe has no fallback handler', () => {
    expect(isTokenCallbackHandler('11155111', undefined)).toBe(false)
  })
})

describe('getDefaultFallbackHandlerAddress', () => {
  it('should return the 1.5.0 CompatibilityFallbackHandler, when the Safe is an L2 Safe of version 1.5.0', () => {
    expect(getDefaultFallbackHandlerAddress('11155111', '1.5.0+L2')).toBe('0x3EfCBb83A4A7AfcB4F68D501E2c2203a38be77f4')
  })

  it('should return nothing, when the version has no deployment', () => {
    expect(getDefaultFallbackHandlerAddress('11155111', '9.9.9')).toBeUndefined()
  })
})

describe('isUnknownFallbackHandler', () => {
  const SEPOLIA = '11155111'

  it('should be true, when the handler is a third-party contract', () => {
    expect(isUnknownFallbackHandler(SEPOLIA, faker.finance.ethereumAddress())).toBe(true)
  })

  it('should be false, when the handler is the CompatibilityFallbackHandler of the Safe version', () => {
    expect(isUnknownFallbackHandler(SEPOLIA, getDefaultFallbackHandlerAddress(SEPOLIA, '1.4.1'))).toBe(false)
  })

  it('should be false, when the handler is the TokenCallbackHandler', () => {
    expect(isUnknownFallbackHandler(SEPOLIA, TOKEN_CALLBACK_HANDLER)).toBe(false)
  })

  it('should be false, when the Safe has no fallback handler', () => {
    expect(isUnknownFallbackHandler(SEPOLIA, undefined)).toBe(false)
    expect(isUnknownFallbackHandler(SEPOLIA, '0x0000000000000000000000000000000000000000')).toBe(false)
  })
})

describe('isCustomFallbackHandler', () => {
  const SEPOLIA = '11155111'
  const EXTENSIBLE_HANDLER = getExtensibleFallbackHandlerDeployment({ version: '1.5.0', network: SEPOLIA })
    ?.networkAddresses[SEPOLIA]

  it.each([
    ['a third-party contract', faker.finance.ethereumAddress()],
    ["CoW's TWAP handler", TWAP_FALLBACK_HANDLER],
    ['the ExtensibleFallbackHandler', EXTENSIBLE_HANDLER],
  ])('should be true, when the handler is %s', (_, handler) => {
    expect(isCustomFallbackHandler(SEPOLIA, handler)).toBe(true)
  })

  it.each([
    ['the CompatibilityFallbackHandler of 1.5.0', getDefaultFallbackHandlerAddress(SEPOLIA, '1.5.0')],
    ['the CompatibilityFallbackHandler of 1.4.1', getDefaultFallbackHandlerAddress(SEPOLIA, '1.4.1')],
    ['the TokenCallbackHandler', TOKEN_CALLBACK_HANDLER],
    ['the zero address', '0x0000000000000000000000000000000000000000'],
    ['not set', undefined],
  ])('should be false, when the handler is %s', (_, handler) => {
    expect(isCustomFallbackHandler(SEPOLIA, handler)).toBe(false)
  })
})
