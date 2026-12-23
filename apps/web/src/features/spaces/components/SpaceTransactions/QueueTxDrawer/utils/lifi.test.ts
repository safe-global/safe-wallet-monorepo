import { faker } from '@faker-js/faker'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { getBridgeSentAmount, getLifiRows } from './lifi'
import { bridgeTxInfo, lifiSwapTxInfo, tokenInfo } from './test-helpers'

const DAI = tokenInfo({ symbol: 'DAI', decimals: 18 })
const USDC = tokenInfo({ symbol: 'USDC', decimals: 6 })
const fees = (integratorFee: string, lifiFee: string) => ({ tokenAddress: USDC.address, integratorFee, lifiFee })
const explorerUrl = (hash: string) => `https://explorer.li.fi/tx/${hash}`

describe('getBridgeSentAmount', () => {
  it('adds the integrator and LI.FI fees to the amount, as the approval covers both', () => {
    const txInfo = { ...bridgeTxInfo('137'), fromAmount: '5000000', fees: fees('25000', '12500') }

    expect(getBridgeSentAmount(txInfo)).toBe('5037500')
  })

  it('is the amount alone when the fees are unknown', () => {
    expect(getBridgeSentAmount({ ...bridgeTxInfo('137'), fromAmount: '5000000', fees: null })).toBe('5000000')
  })
})

describe('getLifiRows', () => {
  const swap = (overrides: Partial<ReturnType<typeof lifiSwapTxInfo>> = {}) => ({
    ...lifiSwapTxInfo(),
    fromToken: DAI,
    fromAmount: '10000000000000000000',
    toToken: USDC,
    toAmount: '9950000',
    fees: { tokenAddress: DAI.address, integratorFee: '25000000000000000', lifiFee: '0' },
    lifiExplorerUrl: null,
    ...overrides,
  })

  it('shows the price of a swap, sell token first, and its fees in the sell token', () => {
    expect(getLifiRows(swap())).toEqual([
      { label: 'Price', value: { kind: 'text', text: '1 DAI = 0.995 USDC', tone: undefined } },
      { label: 'Fees', value: { kind: 'text', text: '0.025 DAI', tone: undefined } },
    ])
  })

  it('leaves out the price when an amount is zero', () => {
    expect(getLifiRows(swap({ toAmount: '0' })).map(({ label }) => label)).toEqual(['Fees'])
  })

  it('says the fees are unavailable when the gateway could not decode them', () => {
    expect(getLifiRows(swap({ fees: null }))).toContainEqual({ label: 'Fees', value: { kind: 'unavailable' } })
  })

  it('links the swap to the LI.FI explorer by its short hash', () => {
    const hash = faker.string.hexadecimal({ length: 64, casing: 'lower' })

    expect(getLifiRows(swap({ lifiExplorerUrl: explorerUrl(hash) }))).toContainEqual({
      label: 'LI.FI explorer',
      value: { kind: 'mono', text: shortenAddress(hash), href: explorerUrl(hash) },
    })
  })

  it("shows a bridge's fees and explorer link, with no price", () => {
    const hash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const bridge = {
      ...bridgeTxInfo('137'),
      fromToken: USDC,
      fees: fees('25000', '12500'),
      explorerUrl: explorerUrl(hash),
    }

    expect(getLifiRows(bridge)).toEqual([
      { label: 'Fees', value: { kind: 'text', text: '0.0375 USDC', tone: undefined } },
      { label: 'LI.FI explorer', value: { kind: 'mono', text: shortenAddress(hash), href: explorerUrl(hash) } },
    ])
  })
})
