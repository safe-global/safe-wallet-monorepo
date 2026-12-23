import { faker } from '@faker-js/faker'
import type { CustomTransactionInfo, Erc20Token } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { getLatestSpendingLimitAddress } from '@/features/spending-limits/public/services/spendingLimitDeployments'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { getSpendingLimitRows, isSpendingLimitCall } from './spendingLimit'
import { getTypeRows, hasOwnSection } from './summary'
import { customTxInfo, drawerSource, NATIVE, queuedTx, randomAddress } from './test-helpers'

const CHAIN_ID = '11155111'
const MODULE = getLatestSpendingLimitAddress(CHAIN_ID) ?? ''
const BENEFICIARY = randomAddress()
const USDC: Erc20Token = {
  address: randomAddress(),
  name: 'USD Coin',
  symbol: 'USDC',
  decimals: 6,
  logoUri: faker.image.url(),
  type: 'ERC20',
}

const callTxInfo = (methodName: string): CustomTransactionInfo => customTxInfo({ to: { value: MODULE }, methodName })

const rows = (methodName: string, values: string[], loading = false) => {
  const txInfo = callTxInfo(methodName)
  const txData = transactionDataBuilder()
    .with({
      dataDecoded: { method: methodName, parameters: values.map((value) => ({ name: '', type: '', value })) },
      tokenInfoIndex: { [USDC.address]: USDC },
    })
    .build()
  const details = transactionDetailsBuilder().with({ txData }).build()
  return getSpendingLimitRows(
    drawerSource(queuedTx(txInfo), { chainId: CHAIN_ID, details, detailsLoading: loading }),
    txInfo,
    NATIVE,
  )
}

describe('isSpendingLimitCall', () => {
  it('is true for setAllowance and deleteAllowance on the allowance module', () => {
    expect(isSpendingLimitCall(callTxInfo('setAllowance'), CHAIN_ID)).toBe(true)
    expect(isSpendingLimitCall(callTxInfo('deleteAllowance'), CHAIN_ID)).toBe(true)
  })

  it('is false for the same method on another contract', () => {
    expect(
      isSpendingLimitCall(customTxInfo({ to: { value: randomAddress() }, methodName: 'setAllowance' }), CHAIN_ID),
    ).toBe(false)
  })
})

describe('getSpendingLimitRows', () => {
  it('shows the beneficiary, the amount in tokens and the reset period of a new limit', () => {
    expect(rows('setAllowance', [BENEFICIARY, USDC.address, '5000000', '1440'])).toEqual([
      {
        label: 'Beneficiary',
        value: expect.objectContaining({ party: expect.objectContaining({ address: BENEFICIARY }) }),
      },
      { id: 'amount', label: 'Amount', value: expect.objectContaining({ kind: 'token', amount: '5 USDC' }) },
      { label: 'Resets', value: expect.objectContaining({ text: '1 day' }) },
    ])
  })

  it('reads the zero address as the native token and zero minutes as a one time limit', () => {
    const [, amount, resets] = rows('setAllowance', [BENEFICIARY, ZERO_ADDRESS, '1000000000000000000', '0'])

    expect(amount.value).toMatchObject({ amount: `1 ${NATIVE.symbol}` })
    expect(resets.value).toMatchObject({ text: 'One time' })
  })

  it('falls back to the raw amount and the minutes when it does not know the token or period', () => {
    const [, amount, resets] = rows('setAllowance', [BENEFICIARY, randomAddress(), '123', '7'])

    expect(amount).toMatchObject({ label: 'Raw amount', value: { kind: 'mono', text: '123' } })
    expect(resets.value).toMatchObject({ text: 'Every 7 minutes' })
  })

  it('shows the reset period as unavailable when the call data has none', () => {
    const [, , resets] = rows('setAllowance', [BENEFICIARY, USDC.address, '5000000'])

    expect(resets).toEqual({ label: 'Resets', value: { kind: 'unavailable' } })
  })

  it('names the beneficiary and token of a removed limit', () => {
    expect(rows('deleteAllowance', [BENEFICIARY, USDC.address]).map(({ label }) => label)).toEqual([
      'Beneficiary',
      'Token',
    ])
  })

  it('shows a loading row until the details arrive', () => {
    expect(rows('setAllowance', [], true)).toEqual([{ label: 'Spending limit', value: expect.anything() }])
  })
})

describe('spending limits in Summary', () => {
  const source = (to: string) => {
    const txInfo = customTxInfo({ to: { value: to }, methodName: 'setAllowance' })
    const txData = transactionDataBuilder()
      .with({
        dataDecoded: {
          method: 'setAllowance',
          parameters: [BENEFICIARY, USDC.address, '5000000', '1440'].map((value) => ({ name: '', type: '', value })),
        },
        tokenInfoIndex: { [USDC.address]: USDC },
      })
      .build()
    const details = transactionDetailsBuilder().with({ txData }).build()
    return drawerSource(queuedTx(txInfo), { chainId: CHAIN_ID, details })
  }

  it('lists a spending limit in Summary instead of its own contract call section', () => {
    const { tx } = source(MODULE)

    expect(getTypeRows(source(MODULE), NATIVE).map(({ label }) => label)).toEqual(['Beneficiary', 'Amount', 'Resets'])
    expect(hasOwnSection(tx, CHAIN_ID)).toBe(false)
  })

  it('keeps the contract call section for the same method on another contract', () => {
    expect(hasOwnSection(source(randomAddress()).tx, CHAIN_ID)).toBe(true)
  })
})
