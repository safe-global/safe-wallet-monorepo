import { faker } from '@faker-js/faker'
import { selectContactOnActiveSafeChain, selectTotalContactCount } from '../addressBookSlice'
import type { RootState } from '../index'

describe('addressBookSlice selectors', () => {
  describe('selectTotalContactCount', () => {
    it('should return 0 when no contacts exist', () => {
      const state = {
        addressBook: {
          contacts: {},
          selectedContact: null,
        },
      } as unknown as RootState

      const result = selectTotalContactCount(state)
      expect(result).toBe(0)
    })

    it('should return correct count when contacts exist', () => {
      const state = {
        addressBook: {
          contacts: {
            '0x1': { value: '0x1', name: 'Alice', chainIds: ['1'] },
            '0x2': { value: '0x2', name: 'Bob', chainIds: ['137'] },
            '0x3': { value: '0x3', name: 'Charlie', chainIds: ['1', '137'] },
          },
          selectedContact: null,
        },
      } as unknown as RootState

      const result = selectTotalContactCount(state)
      expect(result).toBe(3)
    })

    it('should return 1 when only one contact exists', () => {
      const state = {
        addressBook: {
          contacts: {
            '0x1': { value: '0x1', name: 'Alice', chainIds: ['1'] },
          },
          selectedContact: null,
        },
      } as unknown as RootState

      const result = selectTotalContactCount(state)
      expect(result).toBe(1)
    })

    it('should handle large number of contacts', () => {
      const contacts: Record<string, { value: string; name: string; chainIds: string[] }> = {}
      for (let i = 0; i < 100; i++) {
        contacts[`0x${i}`] = { value: `0x${i}`, name: `Contact ${i}`, chainIds: ['1'] }
      }

      const state = {
        addressBook: {
          contacts,
          selectedContact: null,
        },
      } as unknown as RootState

      const result = selectTotalContactCount(state)
      expect(result).toBe(100)
    })
  })

  describe('selectContactOnActiveSafeChain', () => {
    const address = faker.finance.ethereumAddress()
    const stateWithContact = (chainIds: string[], activeChainId: string | null = '100') =>
      ({
        activeSafe: activeChainId ? { address: faker.finance.ethereumAddress(), chainId: activeChainId } : null,
        addressBook: {
          contacts: { [address]: { value: address, name: faker.person.firstName(), chainIds } },
          selectedContact: null,
        },
      }) as unknown as RootState

    it('returns the contact when it is saved for the chain of the active Safe', () => {
      const result = selectContactOnActiveSafeChain(address)(stateWithContact(['1', '100']))

      expect(result?.value).toBe(address)
    })

    it('returns null when the contact is saved only for other chains', () => {
      const result = selectContactOnActiveSafeChain(address)(stateWithContact(['1']))

      expect(result).toBeNull()
    })

    it('returns the contact on any chain when it is saved without networks', () => {
      const result = selectContactOnActiveSafeChain(address)(stateWithContact([]))

      expect(result?.value).toBe(address)
    })

    it('returns null for a chain-restricted contact when there is no active Safe', () => {
      const result = selectContactOnActiveSafeChain(address)(stateWithContact(['1'], null))

      expect(result).toBeNull()
    })
  })
})
