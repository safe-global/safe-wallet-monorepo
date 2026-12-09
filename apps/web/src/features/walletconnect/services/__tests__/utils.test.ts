import { getInternalError } from '@walletconnect/utils'
import { faker } from '@faker-js/faker'
import { sessionProposalBuilder } from '@/tests/builders/walletConnect'
import { getProposalOrigin, isExpiredProposalError, splitError } from '../utils'

describe('WalletConnect utils', () => {
  describe('splitError', () => {
    it('should return the error summary and detail', () => {
      const error = new Error('WalletConnect failed to switch chain: { session: "0x1234", chainId: 1 }')
      const [summary, detail] = splitError(error.message)
      expect(summary).toEqual('WalletConnect failed to switch chain')
      expect(detail).toEqual('{ session: "0x1234", chainId: 1 }')
    })

    it('should return the error summary if no details', () => {
      const error = new Error('WalletConnect failed to switch chain')
      const [summary, detail] = splitError(error.message)
      expect(summary).toEqual('WalletConnect failed to switch chain')
      expect(detail).toBeUndefined()
    })
  })

  describe('isExpiredProposalError', () => {
    it.each(['Missing or invalid. Record was recently deleted - proposal: 1234', 'No matching key. proposal: 1234'])(
      'detects "%s"',
      (message) => {
        expect(isExpiredProposalError(new Error(message))).toBe(true)
      },
    )

    // Built by the SDK, so an upgrade that rewords the error fails here instead of in production
    it.each([
      ['EXPIRED', 'proposal id: 1234'],
      ['NO_MATCHING_KEY', "proposal id doesn't exist: 1234"],
    ] as const)('detects the SDK %s error for a proposal', (key, context) => {
      const { message } = getInternalError(key, context)
      expect(isExpiredProposalError(new Error(message))).toBe(true)
    })

    it.each(['User rejected', 'Network request failed', ''])('ignores "%s"', (message) => {
      expect(isExpiredProposalError(new Error(message))).toBe(false)
    })
  })

  describe('getProposalOrigin', () => {
    it('returns the origin that WalletConnect Verify attested', () => {
      const origin = faker.internet.url({ appendSlash: false })
      const proposal = sessionProposalBuilder({ validation: 'INVALID', origin, url: faker.internet.url() })

      expect(getProposalOrigin(proposal)).toBe(origin)
    })

    it('returns the URL the dApp claims when the SDK reports no origin', () => {
      const url = faker.internet.url({ appendSlash: false })
      const proposal = sessionProposalBuilder({ validation: 'UNKNOWN', origin: '', url })

      expect(getProposalOrigin(proposal)).toBe(url)
    })
  })
})
