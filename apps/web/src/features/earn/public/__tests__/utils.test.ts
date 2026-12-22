import { getAddress } from 'ethers'
import { vaultTypeToLabel, isEligibleEarnToken } from '../utils'
import { EligibleEarnTokens, VaultAPYs } from '../constants'

describe('vaultTypeToLabel', () => {
  it('maps VaultDeposit to Deposit', () => {
    expect(vaultTypeToLabel.VaultDeposit).toBe('Deposit')
  })

  it('maps VaultRedeem to Withdraw', () => {
    expect(vaultTypeToLabel.VaultRedeem).toBe('Withdraw')
  })
})

describe('isEligibleEarnToken', () => {
  it('returns true for eligible token on chain 1', () => {
    // USDT on mainnet
    expect(isEligibleEarnToken('1', '0xdAC17F958D2ee523a2206206994597C13D831ec7')).toBe(true)
  })

  it('returns true for eligible token on chain 8453', () => {
    // USDC on Base
    expect(isEligibleEarnToken('8453', '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913')).toBe(true)
  })

  it('returns false for ineligible token address', () => {
    expect(isEligibleEarnToken('1', '0x0000000000000000000000000000000000000000')).toBe(false)
  })

  it('returns undefined for unsupported chain', () => {
    expect(isEligibleEarnToken('137', '0xdAC17F958D2ee523a2206206994597C13D831ec7')).toBeUndefined()
  })

  it.each([
    ['wstETH', '0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0'],
    ['WBTC', '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599'],
  ])('returns false for delisted %s on chain 1', (_symbol, address) => {
    expect(isEligibleEarnToken('1', address)).toBe(false)
  })

  it('returns true for checksummed EURCV on chain 1', () => {
    expect(isEligibleEarnToken('1', '0x5F7827FDeb7c20b443265Fc2F40845B715385Ff2')).toBe(true)
  })
})

describe('earn token constants', () => {
  const allAddresses = [
    ...Object.values(EligibleEarnTokens).flat(),
    ...Object.values(VaultAPYs).flatMap((apys) => Object.keys(apys)),
  ]

  it.each(allAddresses)('stores %s checksummed, as the gateway returns it', (address) => {
    expect(address).toBe(getAddress(address))
  })

  it('has an APY for every eligible token', () => {
    Object.entries(EligibleEarnTokens).forEach(([chainId, addresses]) => {
      addresses.forEach((address) => expect(VaultAPYs[chainId][address]).toEqual(expect.any(Number)))
    })
  })
})
