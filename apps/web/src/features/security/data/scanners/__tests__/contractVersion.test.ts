import type { Mock } from 'vitest'
import { contractVersionScanner } from '../contractVersion'
import { createMockContext } from '../../../public/utils/test-helpers'

vi.mock('@safe-global/utils/services/contracts/safeContracts', () => ({
  isValidMasterCopy: vi.fn(),
  isUnsupportedMastercopyMigratable: vi.fn(),
}))

import {
  isValidMasterCopy,
  isUnsupportedMastercopyMigratable,
} from '@safe-global/utils/services/contracts/safeContracts'

const mockIsValidMasterCopy = isValidMasterCopy as Mock
const mockIsUnsupportedMastercopyMigratable = isUnsupportedMastercopyMigratable as Mock

describe('contractVersionScanner', () => {
  beforeEach(() => {
    mockIsValidMasterCopy.mockReturnValue(true)
    mockIsUnsupportedMastercopyMigratable.mockReturnValue(false)
  })

  it('returns critical issue for unsupported mastercopy', async () => {
    mockIsValidMasterCopy.mockReturnValue(false)
    mockIsUnsupportedMastercopyMigratable.mockReturnValue(false)

    const result = await contractVersionScanner.scan(createMockContext({ implementationVersionState: 'UNKNOWN' }))
    expect(result.status).toBe('issue')
    expect(result.severity).toBe('Critical')
    expect(result.score).toBe(10)
  })

  it('suggests migration when mastercopy migration is possible', async () => {
    mockIsValidMasterCopy.mockReturnValue(false)
    mockIsUnsupportedMastercopyMigratable.mockReturnValue(true)

    const result = await contractVersionScanner.scan(createMockContext({ implementationVersionState: 'UNKNOWN' }))
    expect(result.status).toBe('issue')
    expect(result.remediation).toContain('migrate')
    expect(result.ctaLabelOverride).toBe('Migrate')
  })

  it('returns issue for an outdated Gnosis-deployed mastercopy below 1.3.0', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: false,
        masterCopyDeployer: 'Gnosis',
        version: '1.1.1',
        latestVersion: '1.4.1',
      }),
    )
    expect(result.status).toBe('issue')
    expect(result.severity).toBe('High')
    expect(result.score).toBe(30)
    expect(result.upgradeAvailable).toBeUndefined()
  })

  it('returns clear with an available upgrade for an official 1.3.0 mastercopy when latest is 1.4.1', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: true,
        masterCopyDeployer: 'Gnosis',
        version: '1.3.0',
        latestVersion: '1.4.1',
      }),
    )
    expect(result.status).toBe('clear')
    expect(result.severity).toBe('Low')
    expect(result.score).toBe(100)
    expect(result.upgradeAvailable).toBe(true)
    expect(result.evidence).toEqual([
      { label: 'Current version', value: '1.3.0' },
      { label: 'Latest version', value: '1.4.1' },
    ])
  })

  it('returns clear with an available upgrade for 1.3.0+L2 when chain latest is 1.4.1', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: true,
        masterCopyDeployer: 'Gnosis',
        version: '1.3.0+L2',
        latestVersion: '1.4.1',
      }),
    )
    expect(result.status).toBe('clear')
    expect(result.score).toBe(100)
    expect(result.upgradeAvailable).toBe(true)
  })

  it('returns clear with an available upgrade for 1.4.1 when chain latest is 1.5.1', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: true,
        masterCopyDeployer: 'Gnosis',
        version: '1.4.1',
        latestVersion: '1.5.1',
      }),
    )
    expect(result.status).toBe('clear')
    expect(result.upgradeAvailable).toBe(true)
  })

  it('still flags an outdated 1.3.0 mastercopy whose implementation address is unrecognized', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: true,
        masterCopyDeployer: 'Gnosis',
        version: '1.3.0',
        latestVersion: '1.4.1',
        implementationAddress: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
      }),
    )
    expect(result.status).toBe('issue')
    expect(result.score).toBe(30)
    expect(result.upgradeAvailable).toBeUndefined()
  })

  it('returns clear for 1.4.1+L2 when chain latest is 1.4.1 (L2 metadata equals latest)', async () => {
    // implementationVersionState is UP_TO_DATE here because the gateway already
    // considers 1.4.1+L2 equivalent to 1.4.1. Default ctx state covers this.
    const result = await contractVersionScanner.scan(
      createMockContext({
        version: '1.4.1+L2',
        latestVersion: '1.4.1',
      }),
    )
    expect(result.status).toBe('clear')
  })

  it('defers to gateway and returns issue when implementationVersionState is OUTDATED but version is null', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: false,
        masterCopyDeployer: 'Gnosis',
        version: null,
        latestVersion: '1.4.1',
      }),
    )
    expect(result.status).toBe('issue')
    expect(result.severity).toBe('High')
    expect(result.score).toBe(30)
  })

  it('defers to gateway and returns issue when implementationVersionState is OUTDATED but version is not valid semver', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: false,
        masterCopyDeployer: 'Gnosis',
        version: 'not-a-version',
        latestVersion: '1.4.1',
      }),
    )
    expect(result.status).toBe('issue')
    expect(result.severity).toBe('High')
    expect(result.score).toBe(30)
  })

  it('trusts semver over gateway OUTDATED when semver confirms version is current (1.4.1+L2 vs 1.4.1)', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: true,
        masterCopyDeployer: 'Gnosis',
        version: '1.4.1+L2',
        latestVersion: '1.4.1',
      }),
    )
    expect(result.status).toBe('clear')
    expect(result.upgradeAvailable).toBeUndefined()
  })

  it('returns clear for outdated non-Gnosis deployer', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: false,
        masterCopyDeployer: 'Circles',
        version: '1.3.0',
        latestVersion: '1.4.1',
      }),
    )
    expect(result.status).toBe('clear')
  })

  it('returns clear for up-to-date version with known implementation', async () => {
    const result = await contractVersionScanner.scan(createMockContext())
    expect(result.status).toBe('clear')
    expect(result.severity).toBe('Low')
    expect(result.score).toBe(100)
  })

  it('returns issue for up-to-date version with unrecognized implementation address', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationAddress: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
      }),
    )
    expect(result.status).toBe('issue')
    expect(result.severity).toBe('High')
    expect(result.score).toBe(30)
    // Full address so EvidenceList shortens it and adds a copy button (WA-2371).
    expect(result.evidence).toContainEqual({
      label: 'Implementation',
      value: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
    })
  })

  it('returns clear for known L2 singleton address', async () => {
    // Safe L2 v1.3.0 on mainnet
    const result = await contractVersionScanner.scan(
      createMockContext({
        chainId: '1',
        implementationAddress: '0x3E5c63644E683549055b9Be8653de26E0B4CD36E',
      }),
    )
    expect(result.status).toBe('clear')
  })

  it('returns clear for a 1.5.0 Safe with the 1.5.0 L2 singleton', async () => {
    // SafeL2 v1.5.0 on mainnet
    const result = await contractVersionScanner.scan(
      createMockContext({
        chainId: '1',
        version: '1.5.0',
        latestVersion: '1.5.0',
        implementationAddress: '0xEdd160fEBBD92E350D4D398fb636302fccd67C7e',
      }),
    )
    expect(result.status).toBe('clear')
    expect(result.score).toBe(100)
  })

  it('returns clear for a 1.5.0 Safe with the 1.5.0 L1 singleton', async () => {
    // Safe v1.5.0 on mainnet
    const result = await contractVersionScanner.scan(
      createMockContext({
        chainId: '1',
        version: '1.5.0',
        latestVersion: '1.5.0',
        implementationAddress: '0xFf51A5898e281Db6DfC7855790607438dF2ca44b',
      }),
    )
    expect(result.status).toBe('clear')
    expect(result.score).toBe(100)
  })

  it('returns partial when original deployment used unrecognized implementation', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        creationInfo: {
          factoryAddress: '0xa6B71E26C5e0845f74c812102Ca7114b6a896AB2',
          creator: '0x1234',
          masterCopy: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
          transactionHash: '0xabc',
        },
      }),
    )
    expect(result.status).toBe('partial')
    expect(result.severity).toBe('Medium')
    expect(result.score).toBe(60)
    expect(result.evidence).toContainEqual({
      label: 'Original implementation',
      value: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
    })
    expect(result.upgradeAvailable).toBeUndefined()
    expect(result.remediation).not.toContain('up to date')
  })

  it('keeps the unrecognized original implementation finding on a Safe that can be updated', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        implementationVersionState: 'OUTDATED',
        isNonCriticalUpdate: true,
        masterCopyDeployer: 'Gnosis',
        version: '1.3.0',
        latestVersion: '1.4.1',
        creationInfo: {
          factoryAddress: '0xa6B71E26C5e0845f74c812102Ca7114b6a896AB2',
          creator: '0x1234',
          masterCopy: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
          transactionHash: '0xabc',
        },
      }),
    )
    expect(result.status).toBe('partial')
    expect(result.score).toBe(60)
    expect(result.upgradeAvailable).toBe(true)
    expect(result.evidence).toEqual([
      { label: 'Current version', value: '1.3.0' },
      { label: 'Latest version', value: '1.4.1' },
      { label: 'Original implementation', value: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF' },
      { label: 'Status', value: 'Deployed with unrecognized implementation' },
    ])
    expect(result.remediation).not.toContain('up to date')
  })

  it('returns clear when creation master copy is a known deployment', async () => {
    const result = await contractVersionScanner.scan(
      createMockContext({
        chainId: '1',
        creationInfo: {
          factoryAddress: '0xa6B71E26C5e0845f74c812102Ca7114b6a896AB2',
          creator: '0x1234',
          masterCopy: '0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552',
          transactionHash: '0xabc',
        },
      }),
    )
    expect(result.status).toBe('clear')
  })
})
