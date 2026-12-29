import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { getAllowlistPairKeys } from '../allowlistPairs'

describe('getAllowlistPairKeys', () => {
  it('should, when a token rule lists recipients, key each token and recipient pair in lowercase', () => {
    const token = fakerChecksummedAddress()
    const alice = fakerChecksummedAddress()
    const bob = fakerChecksummedAddress()

    const keys = getAllowlistPairKeys([{ tokenAddress: token, recipients: [alice, bob] }])

    expect([...keys]).toEqual([
      `${token.toLowerCase()}:${alice.toLowerCase()}`,
      `${token.toLowerCase()}:${bob.toLowerCase()}`,
    ])
  })

  it('should, when the rule is for the native token, key it as the zero address', () => {
    const alice = fakerChecksummedAddress()

    const keys = getAllowlistPairKeys([{ tokenAddress: ZERO_ADDRESS, recipients: [alice] }])

    expect([...keys]).toEqual([`${ZERO_ADDRESS}:${alice.toLowerCase()}`])
  })
})
