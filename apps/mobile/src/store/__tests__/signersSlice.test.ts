import signersReducer, { addSigner, selectSafeSigners, selectSigners, selectTotalSignerCount } from '../signersSlice'
import { addSafe } from '../safesSlice'
import { addSignerWithEffects, computeSignerChainIds } from '../signerThunks'
import { selectActiveSigner } from '../activeSignerSlice'
import { selectAllContacts, selectContactByAddress } from '../addressBookSlice'
import type { RootState } from '../index'
import { faker } from '@faker-js/faker'
import { getAddress } from 'ethers'
import type { SignerInfo } from '@/src/types/address'
import { createTestStore, type TestStoreState } from '@/src/tests/test-utils'
import { generateSafeOverview } from '@/src/tests/factories/safe'

// Helper function to generate a valid Ethereum address
const generateEthereumAddress = (): `0x${string}` => {
  return faker.finance.ethereumAddress() as `0x${string}`
}

const makeOverview = (chainId: string, owners: string[]) => generateSafeOverview({ chainId, owners })

// Helper function to generate private key signer
const generatePrivateKeySigner = (overrides?: Partial<Omit<SignerInfo, 'type' | 'derivationPath'>>): SignerInfo => ({
  value: generateEthereumAddress(),
  name: faker.person.firstName(),
  type: 'private-key' as const,
  ...overrides,
})

// Helper function to generate ledger signer
const _generateLedgerSigner = (overrides?: Partial<Omit<SignerInfo, 'type'>>): SignerInfo => ({
  value: generateEthereumAddress(),
  name: faker.person.firstName(),
  type: 'ledger' as const,
  derivationPath: `m/44'/60'/0'/0/${faker.number.int({ min: 0, max: 9 })}`,
  ...overrides,
})

// Helper function to generate any signer (defaults to private-key)
const generateSignerInfo = (
  overrides?: { type?: 'private-key' } & Partial<Omit<SignerInfo, 'type' | 'derivationPath'>>,
): SignerInfo => {
  return generatePrivateKeySigner(overrides)
}

describe('signersSlice', () => {
  beforeEach(() => {
    // Set a seed for consistent test results
    faker.seed(123)
  })

  it('adds a signer', () => {
    const signer = generateSignerInfo()
    const state = signersReducer(undefined, addSigner(signer))
    expect(state[signer.value]).toEqual(signer)
  })

  describe('addSignerWithEffects', () => {
    const mockSigner = generateSignerInfo({ name: 'Test Signer' })

    it('should add signer to the store', async () => {
      const store = createTestStore()

      await store.dispatch(addSignerWithEffects(mockSigner))

      const state = store.getState()
      const signers = selectSigners(state)

      expect(signers[mockSigner.value]).toEqual(mockSigner)
    })

    it('should set active signer when activeSafe exists and no active signer for that safe', async () => {
      const safeAddress = generateEthereumAddress()
      const mockActiveSafe = {
        address: safeAddress,
        chainId: faker.number.int({ min: 1, max: 100 }).toString(),
      }

      const initialState: TestStoreState = {
        activeSafe: mockActiveSafe,
        activeSigner: {}, // No active signer for this safe
      }

      const store = createTestStore(initialState)

      await store.dispatch(addSignerWithEffects(mockSigner))

      const state = store.getState()

      // Check that signer was added
      const signers = selectSigners(state)
      expect(signers[mockSigner.value]).toEqual(mockSigner)

      // Check that active signer was set
      const activeSigner = selectActiveSigner(state, safeAddress)
      expect(activeSigner).toEqual(mockSigner)
    })

    it('should not set active signer when activeSafe exists but already has an active signer', async () => {
      const safeAddress = generateEthereumAddress()
      const mockActiveSafe = {
        address: safeAddress,
        chainId: faker.number.int({ min: 1, max: 100 }).toString(),
      }

      const existingActiveSigner = generateSignerInfo({ name: 'Existing Signer' })

      const initialState: TestStoreState = {
        activeSafe: mockActiveSafe,
        activeSigner: {
          [safeAddress]: existingActiveSigner, // Already has an active signer
        },
      }

      const store = createTestStore(initialState)

      await store.dispatch(addSignerWithEffects(mockSigner))

      const state = store.getState()

      // Check that signer was added
      const signers = selectSigners(state)
      expect(signers[mockSigner.value]).toEqual(mockSigner)

      // Check that active signer was NOT changed
      const activeSigner = selectActiveSigner(state, safeAddress)
      expect(activeSigner).toEqual(existingActiveSigner)
      expect(activeSigner).not.toEqual(mockSigner)
    })

    it('should not set active signer when activeSafe is null', async () => {
      const initialState: TestStoreState = {
        activeSafe: null,
        activeSigner: {},
      }

      const store = createTestStore(initialState)

      await store.dispatch(addSignerWithEffects(mockSigner))

      const state = store.getState()

      // Check that signer was added
      const signers = selectSigners(state)
      expect(signers[mockSigner.value]).toEqual(mockSigner)

      // Check that no active signer was set (activeSigner should remain empty)
      expect(state.activeSigner).toEqual({})
    })

    it('should not set active signer when activeSafe is undefined', async () => {
      const initialState: TestStoreState = {
        activeSafe: undefined,
        activeSigner: {},
      }

      const store = createTestStore(initialState)

      await store.dispatch(addSignerWithEffects(mockSigner))

      const state = store.getState()

      // Check that signer was added
      const signers = selectSigners(state)
      expect(signers[mockSigner.value]).toEqual(mockSigner)

      // Check that no active signer was set (activeSigner should remain empty)
      expect(state.activeSigner).toEqual({})
    })

    it('should work correctly with multiple signers and safes', async () => {
      const safeAddress1 = generateEthereumAddress()
      const safeAddress2 = generateEthereumAddress()

      const mockSafe1 = {
        address: safeAddress1,
        chainId: faker.number.int({ min: 1, max: 100 }).toString(),
      }

      const signer1 = generateSignerInfo({ name: 'Signer 1' })
      const signer2 = generateSignerInfo({ name: 'Signer 2' })

      const initialState: TestStoreState = {
        activeSafe: mockSafe1,
        activeSigner: {},
      }

      const store = createTestStore(initialState)

      // Add first signer - should become active signer for safe 1
      await store.dispatch(addSignerWithEffects(signer1))

      let state = store.getState()
      expect(selectSigners(state)[signer1.value]).toEqual(signer1)
      expect(selectActiveSigner(state, safeAddress1)).toEqual(signer1)

      // Add second signer - should NOT change active signer for safe 1
      await store.dispatch(addSignerWithEffects(signer2))

      state = store.getState()
      expect(selectSigners(state)[signer2.value]).toEqual(signer2)
      expect(selectActiveSigner(state, safeAddress1)).toEqual(signer1) // Still the first signer
      expect(selectActiveSigner(state, safeAddress2)).toBeUndefined() // No active signer for safe 2
    })

    it('should add a contact to address book when adding a signer', async () => {
      const store = createTestStore()
      const mockSigner = generateSignerInfo({
        value: generateEthereumAddress(),
        name: null,
      })

      await store.dispatch(addSignerWithEffects(mockSigner))

      const state = store.getState()

      // Check that signer was added
      const signers = selectSigners(state)
      expect(signers[mockSigner.value]).toEqual(mockSigner)

      // Check that contact was added to address book
      const contact = selectContactByAddress(mockSigner.value)(state)
      expect(contact).toBeDefined()
      expect(contact?.value).toBe(mockSigner.value)
      expect(contact?.name).toBe(`Signer-${mockSigner.value.slice(-4)}`)
      expect(contact?.chainIds).toEqual([])
    })

    it('should create contact with correct name format using last 4 characters of address when no name provided', async () => {
      const store = createTestStore()
      const testAddress = generateEthereumAddress()
      const testAddressLast4Chars = testAddress.slice(-4)
      const mockSigner = generateSignerInfo({
        value: testAddress,
        name: null, // No name provided
      })

      await store.dispatch(addSignerWithEffects(mockSigner))

      const state = store.getState()
      const contact = selectContactByAddress(mockSigner.value)(state)

      expect(contact?.name).toBe(`Signer-${testAddressLast4Chars}`) // Last 4 characters of the address
    })

    it('should create multiple contacts when adding multiple signers', async () => {
      const store = createTestStore()
      const signer1 = generateSignerInfo({ name: 'Signer 1' })
      const signer2 = generateSignerInfo({ name: 'Signer 2' })
      const signer3 = generateSignerInfo({ name: 'Signer 3' })

      // Add multiple signers
      await store.dispatch(addSignerWithEffects(signer1))
      await store.dispatch(addSignerWithEffects(signer2))
      await store.dispatch(addSignerWithEffects(signer3))

      const state = store.getState()
      const allContacts = selectAllContacts(state)

      // Should have 3 contacts
      expect(allContacts).toHaveLength(3)

      // Check each contact exists and has correct properties
      const contact1 = selectContactByAddress(signer1.value)(state)
      const contact2 = selectContactByAddress(signer2.value)(state)
      const contact3 = selectContactByAddress(signer3.value)(state)

      expect(contact1).toBeDefined()
      expect(contact1?.value).toBe(signer1.value)
      expect(contact1?.name).toBe('Signer 1') // Uses the provided name
      expect(contact1?.chainIds).toEqual([])

      expect(contact2).toBeDefined()
      expect(contact2?.value).toBe(signer2.value)
      expect(contact2?.name).toBe('Signer 2') // Uses the provided name
      expect(contact2?.chainIds).toEqual([])

      expect(contact3).toBeDefined()
      expect(contact3?.value).toBe(signer3.value)
      expect(contact3?.name).toBe('Signer 3') // Uses the provided name
      expect(contact3?.chainIds).toEqual([])
    })

    it('should add contact even when no active safe is present', async () => {
      const initialState: TestStoreState = {
        activeSafe: null,
        activeSigner: {},
      }

      const store = createTestStore(initialState)
      const mockSigner = generateSignerInfo({ name: 'Test Signer' })

      await store.dispatch(addSignerWithEffects(mockSigner))

      const state = store.getState()

      // Check that signer was added
      const signers = selectSigners(state)
      expect(signers[mockSigner.value]).toEqual(mockSigner)

      // Check that contact was still added despite no active safe
      const contact = selectContactByAddress(mockSigner.value)(state)
      expect(contact).toBeDefined()
      expect(contact?.value).toBe(mockSigner.value)
      expect(contact?.name).toBe('Test Signer') // Uses the provided name
      expect(contact?.chainIds).toEqual([])
    })
  })

  describe('computeSignerChainIds', () => {
    const signerAddress = '0xABCDef1234567890abcdef1234567890ABCDEF12'

    it('should return all chain IDs where signer is an owner', () => {
      const safeAddress = generateEthereumAddress()
      const initialState: TestStoreState = {
        safes: {
          [safeAddress]: {
            '1': makeOverview('1', [signerAddress]),
            '137': makeOverview('137', [signerAddress]),
            '10': makeOverview('10', [signerAddress]),
          },
        },
      }

      const store = createTestStore(initialState)
      const result = computeSignerChainIds(signerAddress, store.getState())

      expect(result).toHaveLength(3)
      expect(result).toContain('1')
      expect(result).toContain('137')
      expect(result).toContain('10')
    })

    it('should return empty array when signer is not an owner of any safe', () => {
      const safeAddress = generateEthereumAddress()
      const otherOwner = generateEthereumAddress()
      const initialState: TestStoreState = {
        safes: {
          [safeAddress]: {
            '1': makeOverview('1', [otherOwner]),
          },
        },
      }

      const store = createTestStore(initialState)
      const result = computeSignerChainIds(signerAddress, store.getState())

      expect(result).toEqual([])
    })

    it('should return empty array when safes state is empty', () => {
      const store = createTestStore({ safes: {} })
      const result = computeSignerChainIds(signerAddress, store.getState())

      expect(result).toEqual([])
    })

    it('should return single chain when signer is owner on one chain only', () => {
      const safeAddress = generateEthereumAddress()
      const otherOwner = generateEthereumAddress()
      const initialState: TestStoreState = {
        safes: {
          [safeAddress]: {
            '1': makeOverview('1', [signerAddress]),
            '137': makeOverview('137', [otherOwner]),
          },
        },
      }

      const store = createTestStore(initialState)
      const result = computeSignerChainIds(signerAddress, store.getState())

      expect(result).toEqual(['1'])
    })

    it('should use case-insensitive address comparison', () => {
      const safeAddress = generateEthereumAddress()
      const lowerCaseAddress = signerAddress.toLowerCase()
      const initialState: TestStoreState = {
        safes: {
          [safeAddress]: {
            '1': makeOverview('1', [lowerCaseAddress]),
          },
        },
      }

      const store = createTestStore(initialState)
      const result = computeSignerChainIds(signerAddress, store.getState())

      expect(result).toEqual(['1'])
    })

    it('should deduplicate chain IDs across multiple safes', () => {
      const safeAddress1 = generateEthereumAddress()
      const safeAddress2 = generateEthereumAddress()
      const initialState: TestStoreState = {
        safes: {
          [safeAddress1]: {
            '1': makeOverview('1', [signerAddress]),
            '137': makeOverview('137', [signerAddress]),
          },
          [safeAddress2]: {
            '1': makeOverview('1', [signerAddress]),
            '10': makeOverview('10', [signerAddress]),
          },
        },
      }

      const store = createTestStore(initialState)
      const result = computeSignerChainIds(signerAddress, store.getState())

      expect(result).toHaveLength(3)
      expect(result).toContain('1')
      expect(result).toContain('137')
      expect(result).toContain('10')
    })
  })

  describe('selectTotalSignerCount', () => {
    it('should return 0 for empty signers state', () => {
      const state = { signers: {} } as RootState
      expect(selectTotalSignerCount(state)).toBe(0)
    })

    it('should return correct count for single signer', () => {
      const signer = generateSignerInfo()
      const state = { signers: { [signer.value]: signer } } as RootState
      expect(selectTotalSignerCount(state)).toBe(1)
    })

    it('should return correct count for multiple signers', () => {
      const signer1 = generateSignerInfo()
      const signer2 = generateSignerInfo()
      const signer3 = generateSignerInfo()

      const state = {
        signers: {
          [signer1.value]: signer1,
          [signer2.value]: signer2,
          [signer3.value]: signer3,
        },
      } as RootState

      expect(selectTotalSignerCount(state)).toBe(3)
    })

    it('should update count when signers are added via reducer', () => {
      let state = signersReducer(undefined, { type: 'INIT' })
      expect(selectTotalSignerCount({ signers: state } as RootState)).toBe(0)

      const signer1 = generateSignerInfo()
      state = signersReducer(state, addSigner(signer1))
      expect(selectTotalSignerCount({ signers: state } as RootState)).toBe(1)

      const signer2 = generateSignerInfo()
      state = signersReducer(state, addSigner(signer2))
      expect(selectTotalSignerCount({ signers: state } as RootState)).toBe(2)
    })
  })

  describe('selectSafeSigners', () => {
    it('returns the owners that have an imported signer', () => {
      const owner = generateEthereumAddress()
      const otherOwner = generateEthereumAddress()
      const safeAddress = generateEthereumAddress()
      const store = createTestStore()

      store.dispatch(addSafe({ address: safeAddress, info: { '1': makeOverview('1', [owner, otherOwner]) } }))
      store.dispatch(addSigner(generateSignerInfo({ value: owner })))

      expect(selectSafeSigners(store.getState(), { address: safeAddress, chainId: '1' })).toEqual([owner])
    })

    it('returns empty when the imported signer is not an owner', () => {
      const safeAddress = generateEthereumAddress()
      const store = createTestStore()

      store.dispatch(addSafe({ address: safeAddress, info: { '1': makeOverview('1', [generateEthereumAddress()]) } }))
      store.dispatch(addSigner(generateSignerInfo()))

      expect(selectSafeSigners(store.getState(), { address: safeAddress, chainId: '1' })).toEqual([])
    })

    it('returns empty when the Safe overview for the chain is not loaded', () => {
      const owner = generateEthereumAddress()
      const safeAddress = generateEthereumAddress()
      const store = createTestStore()

      store.dispatch(addSafe({ address: safeAddress, info: { '1': makeOverview('1', [owner]) } }))
      store.dispatch(addSigner(generateSignerInfo({ value: owner })))

      expect(selectSafeSigners(store.getState(), { address: safeAddress, chainId: '137' })).toEqual([])
    })

    it('returns all owners that have an imported signer', () => {
      const owner1 = generateEthereumAddress()
      const owner2 = generateEthereumAddress()
      const ownerWithoutSigner = generateEthereumAddress()
      const safeAddress = generateEthereumAddress()
      const store = createTestStore()

      store.dispatch(
        addSafe({ address: safeAddress, info: { '1': makeOverview('1', [owner1, owner2, ownerWithoutSigner]) } }),
      )
      store.dispatch(addSigner(generateSignerInfo({ value: owner1 })))
      store.dispatch(addSigner(generateSignerInfo({ value: owner2 })))

      expect(selectSafeSigners(store.getState(), { address: safeAddress, chainId: '1' })).toEqual([owner1, owner2])
    })

    it('is scoped per chain', () => {
      const owner = generateEthereumAddress()
      const otherChainOwner = generateEthereumAddress()
      const safeAddress = generateEthereumAddress()
      const store = createTestStore()

      store.dispatch(
        addSafe({
          address: safeAddress,
          info: { '1': makeOverview('1', [owner]), '137': makeOverview('137', [otherChainOwner]) },
        }),
      )
      store.dispatch(addSigner(generateSignerInfo({ value: owner })))

      expect(selectSafeSigners(store.getState(), { address: safeAddress, chainId: '1' })).toEqual([owner])
      expect(selectSafeSigners(store.getState(), { address: safeAddress, chainId: '137' })).toEqual([])
    })

    it('matches owners and signers case-insensitively', () => {
      const owner = getAddress(generateEthereumAddress()) // EIP-55 checksummed, as returned by CGW
      const safeAddress = generateEthereumAddress()
      const store = createTestStore()

      store.dispatch(addSafe({ address: safeAddress, info: { '1': makeOverview('1', [owner]) } }))
      store.dispatch(addSigner(generateSignerInfo({ value: owner.toLowerCase() as `0x${string}` })))

      expect(selectSafeSigners(store.getState(), { address: safeAddress, chainId: '1' })).toEqual([owner])
    })

    it('returns a stable reference for unchanged state', () => {
      const owner = generateEthereumAddress()
      const safeAddress = generateEthereumAddress()
      const store = createTestStore()

      store.dispatch(addSafe({ address: safeAddress, info: { '1': makeOverview('1', [owner]) } }))
      store.dispatch(addSigner(generateSignerInfo({ value: owner })))

      const first = selectSafeSigners(store.getState(), { address: safeAddress, chainId: '1' })
      const second = selectSafeSigners(store.getState(), { address: safeAddress, chainId: '1' })

      expect(second).toBe(first)
    })
  })
})
