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

    expect(getBlockedSpendingLimitTokens([usdc, dai], [usdc.address.toLowerCase()])).toEqual([dai])
  })

  it('returns none while no token is picked for the allowlist', () => {
    expect(getBlockedSpendingLimitTokens([spendingLimitToken('USDC')], [])).toEqual([])
  })
})
