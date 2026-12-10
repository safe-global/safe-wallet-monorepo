import type { Policy, PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import {
  mockActivatingAllowlist,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistChangePending,
  mockExpiredRequestAllowlist,
  mockFailedAllowlist,
  mockPendingAllowlist,
  mockPendingAllowlistUpdate,
  mockProcessingAllowlist,
  mockUnenforcedAllowlist,
} from '../../../../../public/utils/allowlistPolicies'
import { mockActiveSpendingLimit } from '../../../../../public/utils/policies'
import { buildSafeAccountId, flattenSafeAccounts, groupSafeAccounts } from '../../../SafeAccountSelector/utils'
import { findEditableAllowlist, getExistingAllowlistReason, markExistingAllowlists } from '../existingAllowlists'

const CHAIN_ID = '11155111'
const SAFE: PolicySafe = { chainId: CHAIN_ID, address: fakerChecksummedAddress() }

const closedChange = (
  operation: 'create' | 'update',
  closedAs: 'applied' | 'cancelled',
): ReturnType<typeof mockExpiredRequestAllowlist> => {
  const row = mockExpiredRequestAllowlist(operation)
  return { ...row, scheduledChange: { ...row.scheduledChange!, expiresAt: undefined, closedAs } }
}

const onSafe = <T extends Policy>(policy: T, safe: PolicySafe = SAFE): T => ({ ...policy, safe })

const option = (address: string, extra: Partial<SafeAccountOption> = {}): SafeAccountOption => ({
  id: buildSafeAccountId(CHAIN_ID, address),
  chainId: CHAIN_ID,
  address,
  eligibility: 'signer',
  ...extra,
})

describe('existingAllowlists', () => {
  describe('findEditableAllowlist', () => {
    it('should, when the Safe has a live allowlist, return it', () => {
      const live = onSafe(mockActiveAllowlist())

      expect(findEditableAllowlist([onSafe(mockActiveSpendingLimit()), live], SAFE)).toBe(live)
    })

    it('should, when the address case differs, still find the allowlist', () => {
      const live = onSafe(mockActiveAllowlist())

      expect(findEditableAllowlist([live], { ...SAFE, address: SAFE.address.toLowerCase() })).toBe(live)
    })

    it.each([
      ['another chain', { chainId: '1', address: SAFE.address }],
      ['another Safe', { chainId: CHAIN_ID, address: fakerChecksummedAddress() }],
    ])('should, when the allowlist is on %s, return nothing', (_, safe) => {
      expect(findEditableAllowlist([onSafe(mockActiveAllowlist(), safe)], SAFE)).toBeUndefined()
    })

    it.each([
      ['a change waits out the delay', mockAllowlistChangePending],
      ['the removal waits for the guard to come off', mockAllowlistAwaitingGuardRemoval],
      ['it is not enforced', mockUnenforcedAllowlist],
    ])('should, when %s, return nothing', (_, build) => {
      expect(findEditableAllowlist([onSafe(build())], SAFE)).toBeUndefined()
    })

    it.each([
      ['an edit waits for signatures', mockPendingAllowlistUpdate],
      ['an edit waits out the delay', mockAllowlistChangePending],
      ['an edit is processed', () => mockProcessingAllowlist({ operation: 'update' })],
    ])(
      'should, when the row of the rules in force has the row of a change beside it, as %s, return nothing',
      (_, build) => {
        expect(findEditableAllowlist([onSafe(mockActiveAllowlist()), onSafe(build())], SAFE)).toBeUndefined()
      },
    )

    it.each([
      ['an applied edit', () => closedChange('update', 'applied')],
      ['a cancelled edit', () => closedChange('update', 'cancelled')],
      ['an edit whose apply window closed', () => mockExpiredRequestAllowlist('update')],
      ['a failed edit', mockFailedAllowlist],
    ])('should, when the rules in force have the row of %s beside them, return the rules in force', (_, build) => {
      const live = onSafe(mockActiveAllowlist())

      expect(findEditableAllowlist([live, onSafe(build())], SAFE)).toBe(live)
    })
  })

  describe('getExistingAllowlistReason', () => {
    it('should, when the Safe has no allowlist, give no reason', () => {
      expect(getExistingAllowlistReason([onSafe(mockActiveSpendingLimit())], SAFE)).toBeUndefined()
    })

    it('should, when the Safe has a live allowlist the setup can edit, give no reason', () => {
      expect(getExistingAllowlistReason([onSafe(mockActiveAllowlist())], SAFE)).toBeUndefined()
    })

    it.each([
      ['its first setup is waiting for signatures', () => mockPendingAllowlist()],
      ['its first setup is executed and not served yet', () => mockProcessingAllowlist({ operation: 'create' })],
      ['its first setup waits out the guard delay', mockActivatingAllowlist],
    ])('should, when %s, say an allowlist is waiting to be set up', (_, build) => {
      expect(getExistingAllowlistReason([onSafe(build())], SAFE)).toBe('allowlist-setup-pending')
    })

    it.each([
      ['an edit is waiting for signatures', mockPendingAllowlistUpdate],
      ['an edit waits out the guard delay', mockAllowlistChangePending],
      ['the removal waits for the guard to come off', mockAllowlistAwaitingGuardRemoval],
    ])('should, when %s, say its allowlist has a change in progress', (_, build) => {
      expect(getExistingAllowlistReason([onSafe(build())], SAFE)).toBe('allowlist-change-pending')
    })

    it('should, when the live allowlist has the row of an edit beside it, say its allowlist has a change in progress', () => {
      expect(
        getExistingAllowlistReason([onSafe(mockActiveAllowlist()), onSafe(mockPendingAllowlistUpdate())], SAFE),
      ).toBe('allowlist-change-pending')
    })

    it.each([
      ['failed', () => ({ ...mockFailedAllowlist(), operation: 'create' as const })],
      ['ran out of its apply window', () => mockExpiredRequestAllowlist('create')],
      ['was cancelled', () => closedChange('create', 'cancelled')],
    ])('should, when its first setup %s, give no reason', (_, build) => {
      expect(getExistingAllowlistReason([onSafe(build())], SAFE)).toBeUndefined()
    })

    it('should, when the live allowlist has only ended requests beside it, give no reason', () => {
      const policies = [
        onSafe(mockActiveAllowlist()),
        onSafe(closedChange('update', 'applied')),
        onSafe(mockExpiredRequestAllowlist('update')),
        onSafe({ ...mockFailedAllowlist(), closedAs: 'rejected' as const }),
      ]

      expect(getExistingAllowlistReason(policies, SAFE)).toBeUndefined()
    })

    it('should, when its allowlist is not enforced, leave the Safe to the setup', () => {
      expect(getExistingAllowlistReason([onSafe(mockUnenforcedAllowlist())], SAFE)).toBeUndefined()
    })

    it('should, when only another Safe has an allowlist waiting, give no reason', () => {
      const other = { chainId: CHAIN_ID, address: fakerChecksummedAddress() }

      expect(getExistingAllowlistReason([onSafe(mockPendingAllowlist(), other)], SAFE)).toBeUndefined()
    })
  })

  describe('markExistingAllowlists', () => {
    it('should, when a Safe has an allowlist waiting to be set up, disable only that Safe with the reason', () => {
      const free = fakerChecksummedAddress()
      const entries = groupSafeAccounts([option(SAFE.address), option(free)])

      const marked = flattenSafeAccounts(markExistingAllowlists(entries, [onSafe(mockPendingAllowlist())]))

      expect(marked.map(({ address, ineligibleReason }) => [address, ineligibleReason])).toEqual([
        [SAFE.address, 'allowlist-setup-pending'],
        [free, undefined],
      ])
    })

    it('should, when a Safe already has another reason, keep it', () => {
      const entries = groupSafeAccounts([option(SAFE.address, { ineligibleReason: 'unsupported-safe-version' })])

      const [marked] = flattenSafeAccounts(markExistingAllowlists(entries, [onSafe(mockPendingAllowlist())]))

      expect(marked.ineligibleReason).toBe('unsupported-safe-version')
    })
  })
})
