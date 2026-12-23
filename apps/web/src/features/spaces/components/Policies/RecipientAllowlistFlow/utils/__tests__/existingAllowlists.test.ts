import type { Policy, PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import {
  asAllowlistChangeRow,
  mockActivatingAllowlist,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockExpiredRequestAllowlist,
  mockFailedAllowlist,
  mockPartlyEnabledAllowlist,
  mockPendingAllowlist,
  mockPendingAllowlistUpdate,
  mockProcessingAllowlist,
  mockUnenforcedAllowlist,
  withChangeRoot,
} from '../../../../../public/utils/allowlistPolicies'
import { mockActiveSpendingLimit } from '../../../../../public/utils/policies'
import { buildSafeAccountId, flattenSafeAccounts, groupSafeAccounts } from '../../../SafeAccountSelector/utils'
import {
  findEditableAllowlist,
  findPartlyEnabledAllowlist,
  getExistingAllowlistReason,
  hasAllowlist,
  markExistingAllowlists,
} from '../existingAllowlists'

const CHAIN_ID = '11155111'
const DAY_MS = 86_400_000
const SAFE: PolicySafe = { chainId: CHAIN_ID, address: fakerChecksummedAddress() }

const onSafe = <T extends Policy>(policy: T, safe: PolicySafe = SAFE): T => ({ ...policy, safe })

const option = (address: string, extra: Partial<SafeAccountOption> = {}): SafeAccountOption => ({
  id: buildSafeAccountId(CHAIN_ID, address),
  chainId: CHAIN_ID,
  address,
  eligibility: 'signer',
  ...extra,
})

const withExpiredChange = (live: ReturnType<typeof mockActiveAllowlist>, operation: 'update' | 'remove') => ({
  live,
  expired: withChangeRoot(asAllowlistChangeRow(live, mockExpiredRequestAllowlist(operation))),
})

const liveWithExpiredChange = (operation: 'update' | 'remove') =>
  withExpiredChange(onSafe(mockActiveAllowlist()), operation)

const partlyEnabledWithExpiredChange = (missingSlot: 'module' | 'transaction', operation: 'update' | 'remove') =>
  withExpiredChange(onSafe(mockPartlyEnabledAllowlist(missingSlot)), operation)

describe('existingAllowlists', () => {
  describe('hasAllowlist', () => {
    it.each([
      ['in force', mockActiveAllowlist],
      ['partly enabled', () => mockPartlyEnabledAllowlist('module')],
      ['waiting for signatures', mockPendingAllowlist],
    ])('should, when the Safe has an allowlist %s, be true', (_, build) => {
      expect(hasAllowlist([onSafe(build())], SAFE)).toBe(true)
    })

    it('should, when the Safe has only a spending limit, be false', () => {
      expect(hasAllowlist([onSafe(mockActiveSpendingLimit())], SAFE)).toBe(false)
    })

    it('should, when only another Safe has an allowlist, be false', () => {
      const other = { chainId: CHAIN_ID, address: fakerChecksummedAddress() }

      expect(hasAllowlist([onSafe(mockActiveAllowlist(), other)], SAFE)).toBe(false)
    })

    it('should, when the first setup of the allowlist failed, be false', () => {
      expect(hasAllowlist([onSafe(mockFailedAllowlist())], SAFE)).toBe(false)
    })
  })

  describe('findEditableAllowlist', () => {
    it('should, when the Safe has a live allowlist, return it', () => {
      const live = onSafe(mockActiveAllowlist())

      expect(findEditableAllowlist([onSafe(mockActiveSpendingLimit()), live], SAFE, Date.now())).toBe(live)
    })

    it('should, when the address case differs, still find the allowlist', () => {
      const live = onSafe(mockActiveAllowlist())

      expect(findEditableAllowlist([live], { ...SAFE, address: SAFE.address.toLowerCase() }, Date.now())).toBe(live)
    })

    it.each([
      ['another chain', { chainId: '1', address: SAFE.address }],
      ['another Safe', { chainId: CHAIN_ID, address: fakerChecksummedAddress() }],
    ])('should, when the allowlist is on %s, return nothing', (_, safe) => {
      expect(findEditableAllowlist([onSafe(mockActiveAllowlist(), safe)], SAFE, Date.now())).toBeUndefined()
    })

    it.each([
      ['a change waits out the delay', mockAllowlistChangePending],
      ['the removal waits for the guard to come off', mockAllowlistAwaitingGuardRemoval],
      ['it is not enforced', mockUnenforcedAllowlist],
    ])('should, when %s, return nothing', (_, build) => {
      expect(findEditableAllowlist([onSafe(build())], SAFE, Date.now())).toBeUndefined()
    })

    it.each([
      ['an edit waits for signatures', mockPendingAllowlistUpdate],
      ['an edit waits out the delay', mockAllowlistChangePending],
      ['an edit is processed', () => mockProcessingAllowlist({ operation: 'update' })],
    ])(
      'should, when the row of the rules in force has the row of a change beside it, as %s, return nothing',
      (_, build) => {
        expect(
          findEditableAllowlist([onSafe(mockActiveAllowlist()), onSafe(build())], SAFE, Date.now()),
        ).toBeUndefined()
      },
    )

    it.each(['update', 'remove'] as const)(
      'should, when the %s beside the rules in force has expired, still return the allowlist',
      (operation) => {
        const { live, expired } = liveWithExpiredChange(operation)

        expect(findEditableAllowlist([live, expired], SAFE, Date.now())).toBe(live)
      },
    )

    it('should, when the expired change has a cancel queued, still return the allowlist', () => {
      const { live, expired } = liveWithExpiredChange('remove')

      expect(findEditableAllowlist([live, expired, mockAllowlistCancel(expired)], SAFE, Date.now())).toBe(live)
    })

    it('should, when the change beside the rules in force expires only later, return nothing until then', () => {
      const live = onSafe(mockActiveAllowlist())
      const change = asAllowlistChangeRow(live, mockAllowlistChangePending())
      const afterExpiry = Date.now() + 9 * DAY_MS

      expect(findEditableAllowlist([live, change], SAFE, Date.now())).toBeUndefined()
      expect(findEditableAllowlist([live, change], SAFE, afterExpiry)).toBe(live)
    })
  })

  describe('findPartlyEnabledAllowlist', () => {
    it('should, when the guard of the allowlist lacks the module slot, return it', () => {
      const partlyEnabled = onSafe(mockPartlyEnabledAllowlist('module'))

      expect(findPartlyEnabledAllowlist([onSafe(mockActiveSpendingLimit()), partlyEnabled], SAFE, Date.now())).toBe(
        partlyEnabled,
      )
    })

    it.each([
      ['its guard lacks the transaction slot', () => mockPartlyEnabledAllowlist('transaction')],
      ['it is enforced', mockActiveAllowlist],
      ['no slot holds its guard', mockUnenforcedAllowlist],
      [
        'its removal is applied and waits for the guard to come off',
        () => ({ ...mockPartlyEnabledAllowlist('module'), awaitingGuardRemoval: true }),
      ],
    ])('should, when %s, return nothing', (_, build) => {
      expect(findPartlyEnabledAllowlist([onSafe(build())], SAFE, Date.now())).toBeUndefined()
    })

    it('should, when a change of the allowlist is in progress, return nothing', () => {
      const partlyEnabled = onSafe(mockPartlyEnabledAllowlist('module'))

      expect(
        findPartlyEnabledAllowlist([partlyEnabled, onSafe(mockPendingAllowlistUpdate())], SAFE, Date.now()),
      ).toBeUndefined()
    })

    it.each(['update', 'remove'] as const)(
      'should, when the %s beside the partly enabled allowlist has expired, still return the allowlist',
      (operation) => {
        const { live, expired } = partlyEnabledWithExpiredChange('module', operation)

        expect(findPartlyEnabledAllowlist([live, expired], SAFE, Date.now())).toBe(live)
      },
    )

    it('should, when the expired change has a cancel queued, still return the allowlist', () => {
      const { live, expired } = partlyEnabledWithExpiredChange('module', 'remove')

      expect(findPartlyEnabledAllowlist([live, expired, mockAllowlistCancel(expired)], SAFE, Date.now())).toBe(live)
    })

    it('should, when only another Safe has a partly enabled allowlist, return nothing', () => {
      const other = { chainId: CHAIN_ID, address: fakerChecksummedAddress() }

      expect(
        findPartlyEnabledAllowlist([onSafe(mockPartlyEnabledAllowlist('module'), other)], SAFE, Date.now()),
      ).toBeUndefined()
    })
  })

  describe('getExistingAllowlistReason', () => {
    it('should, when the Safe has no allowlist, give no reason', () => {
      expect(getExistingAllowlistReason([onSafe(mockActiveSpendingLimit())], SAFE, Date.now())).toBeUndefined()
    })

    it('should, when the Safe has a live allowlist the setup can edit, give no reason', () => {
      expect(getExistingAllowlistReason([onSafe(mockActiveAllowlist())], SAFE, Date.now())).toBeUndefined()
    })

    it.each([
      ['its first setup is waiting for signatures', () => mockPendingAllowlist()],
      ['its first setup is executed and not served yet', () => mockProcessingAllowlist({ operation: 'create' })],
      ['its first setup waits out the guard delay', mockActivatingAllowlist],
      ['the apply window of its first setup closed', () => mockExpiredRequestAllowlist('create')],
    ])('should, when %s, say an allowlist is waiting to be set up', (_, build) => {
      expect(getExistingAllowlistReason([onSafe(build())], SAFE, Date.now())).toBe('allowlist-setup-pending')
    })

    it.each([
      ['an edit is waiting for signatures', mockPendingAllowlistUpdate],
      ['an edit waits out the guard delay', mockAllowlistChangePending],
      ['the removal waits for the guard to come off', mockAllowlistAwaitingGuardRemoval],
    ])('should, when %s, say its allowlist has a change in progress', (_, build) => {
      expect(getExistingAllowlistReason([onSafe(build())], SAFE, Date.now())).toBe('allowlist-change-pending')
    })

    it('should, when the live allowlist has the row of an edit beside it, say its allowlist has a change in progress', () => {
      expect(
        getExistingAllowlistReason(
          [onSafe(mockActiveAllowlist()), onSafe(mockPendingAllowlistUpdate())],
          SAFE,
          Date.now(),
        ),
      ).toBe('allowlist-change-pending')
    })

    it('should, when the edit beside the live allowlist has expired, give no reason', () => {
      const { live, expired } = liveWithExpiredChange('update')

      expect(getExistingAllowlistReason([live, expired], SAFE, Date.now())).toBeUndefined()
    })

    it('should, when its first setup failed, give no reason', () => {
      expect(
        getExistingAllowlistReason([onSafe({ ...mockFailedAllowlist(), operation: 'create' })], SAFE, Date.now()),
      ).toBeUndefined()
    })

    it('should, when its allowlist is not enforced, leave the Safe to the setup', () => {
      expect(getExistingAllowlistReason([onSafe(mockUnenforcedAllowlist())], SAFE, Date.now())).toBeUndefined()
    })

    it.each([
      ['module', 'update'],
      ['module', 'remove'],
      ['transaction', 'update'],
      ['transaction', 'remove'],
    ] as const)(
      'should, when the guard lacks the %s slot and the %s has expired, leave the Safe to the setup',
      (missingSlot, operation) => {
        const { live, expired } = partlyEnabledWithExpiredChange(missingSlot, operation)

        expect(getExistingAllowlistReason([live, expired], SAFE, Date.now())).toBeUndefined()
      },
    )

    it.each(['module', 'transaction'] as const)(
      'should, when the guard lacks the %s slot and an edit waits for signatures, say its allowlist has a change in progress',
      (missingSlot) => {
        const partlyEnabled = onSafe(mockPartlyEnabledAllowlist(missingSlot))

        expect(
          getExistingAllowlistReason([partlyEnabled, onSafe(mockPendingAllowlistUpdate())], SAFE, Date.now()),
        ).toBe('allowlist-change-pending')
      },
    )

    it('should, when only another Safe has an allowlist waiting, give no reason', () => {
      const other = { chainId: CHAIN_ID, address: fakerChecksummedAddress() }

      expect(getExistingAllowlistReason([onSafe(mockPendingAllowlist(), other)], SAFE, Date.now())).toBeUndefined()
    })
  })

  describe('markExistingAllowlists', () => {
    it('should, when a Safe has an allowlist waiting to be set up, disable only that Safe with the reason', () => {
      const free = fakerChecksummedAddress()
      const entries = groupSafeAccounts([option(SAFE.address), option(free)])

      const marked = flattenSafeAccounts(markExistingAllowlists(entries, [onSafe(mockPendingAllowlist())], Date.now()))

      expect(marked.map(({ address, ineligibleReason }) => [address, ineligibleReason])).toEqual([
        [SAFE.address, 'allowlist-setup-pending'],
        [free, undefined],
      ])
    })

    it('should, when the edit of a Safe has expired, leave the Safe to the setup', () => {
      const { live, expired } = liveWithExpiredChange('update')
      const entries = groupSafeAccounts([option(SAFE.address)])

      const [marked] = flattenSafeAccounts(markExistingAllowlists(entries, [live, expired], Date.now()))

      expect(marked.ineligibleReason).toBeUndefined()
    })

    it('should, when a Safe already has another reason, keep it', () => {
      const entries = groupSafeAccounts([option(SAFE.address, { ineligibleReason: 'unsupported-safe-version' })])

      const [marked] = flattenSafeAccounts(
        markExistingAllowlists(entries, [onSafe(mockPendingAllowlist())], Date.now()),
      )

      expect(marked.ineligibleReason).toBe('unsupported-safe-version')
    })
  })
})
