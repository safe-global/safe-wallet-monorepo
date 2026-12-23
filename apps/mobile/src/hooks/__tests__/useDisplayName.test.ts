import { faker } from '@faker-js/faker'
import { renderHook } from '@/src/tests/test-utils'
import { useDisplayName } from '../useDisplayName'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { TestStoreState } from '@/src/tests/test-utils'

const ACTIVE_CHAIN_ID = '1'

const testAddress = faker.finance.ethereumAddress()

const storeWithContact = (name: string, chainIds: string[]): TestStoreState => ({
  activeSafe: { address: faker.finance.ethereumAddress() as `0x${string}`, chainId: ACTIVE_CHAIN_ID },
  addressBook: {
    contacts: { [testAddress]: { value: testAddress, name, chainIds } },
    selectedContact: null,
  },
})

describe('useDisplayName', () => {
  it('should return address when value is a string', () => {
    const { result } = renderHook(() => useDisplayName({ value: testAddress }))

    expect(result.current.address).toBe(testAddress)
    expect(result.current.displayName).toBeNull()
    expect(result.current.logoUri).toBeNull()
    expect(result.current.nameSource).toBeNull()
  })

  it('should prioritize address book name over CGW name', () => {
    const addressInfo: AddressInfo = {
      value: testAddress,
      name: 'CGW Contract Name',
      logoUri: 'https://example.com/logo.png',
    }

    const { result } = renderHook(
      () => useDisplayName({ value: addressInfo }),
      storeWithContact('Alice Wallet', [ACTIVE_CHAIN_ID]),
    )

    expect(result.current.address).toBe(testAddress)
    expect(result.current.displayName).toBe('Alice Wallet')
    expect(result.current.logoUri).toBe('https://example.com/logo.png')
    expect(result.current.nameSource).toBe('addressBook')
  })

  it('should use an address book name saved for all networks', () => {
    const { result } = renderHook(() => useDisplayName({ value: testAddress }), storeWithContact('Alice Wallet', []))

    expect(result.current.displayName).toBe('Alice Wallet')
    expect(result.current.nameSource).toBe('addressBook')
  })

  it('should not use an address book name saved only for another network', () => {
    const { result } = renderHook(
      () => useDisplayName({ value: testAddress }),
      storeWithContact('Alice Wallet', ['100']),
    )

    expect(result.current.displayName).toBeNull()
    expect(result.current.nameSource).toBeNull()
  })

  it('should use the given chain instead of the chain of the active Safe', () => {
    const { result } = renderHook(
      () => ({
        onGivenChain: useDisplayName({ value: testAddress, chainId: '100' }),
        onActiveChain: useDisplayName({ value: testAddress, chainId: ACTIVE_CHAIN_ID }),
      }),
      storeWithContact('Alice Wallet', ['100']),
    )

    expect(result.current.onGivenChain.displayName).toBe('Alice Wallet')
    expect(result.current.onActiveChain.displayName).toBeNull()
  })

  it('should use CGW name when no address book entry exists', () => {
    const addressInfo: AddressInfo = {
      value: testAddress,
      name: 'CGW Contract Name',
      logoUri: 'https://example.com/logo.png',
    }

    const { result } = renderHook(() => useDisplayName({ value: addressInfo }))

    expect(result.current.address).toBe(testAddress)
    expect(result.current.displayName).toBe('CGW Contract Name')
    expect(result.current.logoUri).toBe('https://example.com/logo.png')
    expect(result.current.nameSource).toBe('cgw')
  })

  it('should return null when no name is available', () => {
    const { result } = renderHook(() => useDisplayName({ value: testAddress }))

    expect(result.current.address).toBe(testAddress)
    expect(result.current.displayName).toBeNull()
    expect(result.current.logoUri).toBeNull()
    expect(result.current.nameSource).toBeNull()
  })

  it('should handle AddressInfo without name', () => {
    const addressInfo: AddressInfo = {
      value: testAddress,
      logoUri: 'https://example.com/logo.png',
    }

    const { result } = renderHook(() => useDisplayName({ value: addressInfo }))

    expect(result.current.address).toBe(testAddress)
    expect(result.current.displayName).toBeNull()
    expect(result.current.logoUri).toBe('https://example.com/logo.png')
    expect(result.current.nameSource).toBeNull()
  })
})
