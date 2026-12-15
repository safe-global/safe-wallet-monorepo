import { faker } from '@faker-js/faker'
import { getAddress } from 'ethers'
import { resolveScannedRecipient } from './scannedRecipient'

const GNOSIS_CHAIN = { chainId: '100', shortName: 'gno', chainName: 'Gnosis Chain' }

const randomAddress = () => getAddress(faker.finance.ethereumAddress())

describe('resolveScannedRecipient', () => {
  it('accepts a bare address without a network', () => {
    const address = randomAddress()

    expect(resolveScannedRecipient(address, GNOSIS_CHAIN)).toEqual({ ok: true, address })
  })

  it('accepts a shortName-prefixed address for the active network', () => {
    const address = randomAddress()

    expect(resolveScannedRecipient(`gno:${address}`, GNOSIS_CHAIN)).toEqual({ ok: true, address })
  })

  it('rejects a shortName-prefixed address for another network and names both networks', () => {
    const result = resolveScannedRecipient(`eth:${randomAddress()}`, GNOSIS_CHAIN)

    expect(result).toEqual({
      ok: false,
      error: 'This address is for another network (eth). Your Safe is on Gnosis Chain.',
    })
  })

  it('accepts an EIP-681 address for the active chain ID', () => {
    const address = randomAddress()

    expect(resolveScannedRecipient(`ethereum:${address}@100`, GNOSIS_CHAIN)).toEqual({ ok: true, address })
  })

  it('rejects an EIP-681 address for another chain ID', () => {
    const result = resolveScannedRecipient(`ethereum:${randomAddress()}@1`, GNOSIS_CHAIN)

    expect(result).toEqual({
      ok: false,
      error: 'This address is for another network (chain ID 1). Your Safe is on Gnosis Chain.',
    })
  })

  it('accepts an EIP-681 address without a chain ID', () => {
    const address = randomAddress()

    expect(resolveScannedRecipient(`ethereum:${address}`, GNOSIS_CHAIN)).toEqual({ ok: true, address })
  })

  it('rejects a prefixed address when the active network is unknown', () => {
    const result = resolveScannedRecipient(`gno:${randomAddress()}`, undefined)

    expect(result).toMatchObject({ ok: false })
  })

  it('returns null for a value that is not an address', () => {
    expect(resolveScannedRecipient(faker.internet.url(), GNOSIS_CHAIN)).toBeNull()
  })
})
