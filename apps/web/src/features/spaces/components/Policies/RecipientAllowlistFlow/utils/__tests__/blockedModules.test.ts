import { fakerChecksummedAddress } from '@/tests/test-utils'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { getBlockedSpendingLimitTokens } from '../blockedModules'

const spendingLimitToken = (symbol: string): PolicyTokenInfo => ({
  address: fakerChecksummedAddress(),
  symbol,
  decimals: 6,
  logoUri: null,
})

describe('getBlockedSpendingLimitTokens', () => {
  it('returns the spending limit tokens that the allowlist does not hold', () => {
    const [usdc, dai] = [spendingLimitToken('USDC'), spendingLimitToken('DAI')]

    expect(
      getBlockedSpendingLimitTokens({ spendingLimitTokens: [usdc, dai], allowedTokens: [usdc.address.toLowerCase()] }),
    ).toEqual([dai])
  })

  it('returns none while no token is picked for the allowlist', () => {
    expect(
      getBlockedSpendingLimitTokens({ spendingLimitTokens: [spendingLimitToken('USDC')], allowedTokens: [] }),
    ).toEqual([])
  })

  it('returns, for an edit, only the spending limit tokens that it takes out of the allowlist', () => {
    const [usdc, dai, weth] = ['USDC', 'DAI', 'WETH'].map(spendingLimitToken)

    expect(
      getBlockedSpendingLimitTokens({
        spendingLimitTokens: [usdc, dai, weth],
        allowedTokens: [usdc.address],
        previousTokens: [usdc.address, dai.address.toLowerCase()],
      }),
    ).toEqual([dai])
  })
})
