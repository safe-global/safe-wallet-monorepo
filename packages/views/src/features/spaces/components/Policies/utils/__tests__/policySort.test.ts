import {
  MOCK_SAFES,
  asActivePolicy,
  mockActivatingPolicy,
  mockPendingPolicy,
  mockProposerPolicy,
  mockRecoveryPolicy,
  mockSpendingLimitPolicy,
  mockUnenforcedPolicy,
} from '@/features/spaces/public/utils/policies'
import {
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockBlockedSpendingLimit,
  mockPartiallyBlockedSpendingLimit,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockExpiredRequestAllowlist,
  mockFailedAllowlist,
  mockPartlyEnabledAllowlist,
  mockPendingAllowlist,
  mockReadyToApplyAllowlist,
  mockUnenforcedAllowlist,
} from '@/features/spaces/public/utils/allowlistPolicies'
import { sortPolicies, type PolicySortContext } from '../policySort'
import { getPolicyStatus, type PendingAllowlistPolicy } from '../../types'
import type { AllowlistState } from '../../allowlistStatus'

const CHAIN_NAMES: Record<string, string> = { '1': 'Ethereum', '137': 'Polygon', '11155111': 'Sepolia' }

const context: PolicySortContext = {
  getSafeName: () => '',
  getChainName: (chainId) => CHAIN_NAMES[chainId] ?? chainId,
  getAllowlistState: () => 'active',
}

describe('sortPolicies', () => {
  it('should, when sorting by rule, order the policies by their derived label', () => {
    const recovery = asActivePolicy(mockRecoveryPolicy())
    const proposer = asActivePolicy(mockProposerPolicy())
    const pending = mockPendingPolicy()

    const sorted = sortPolicies([recovery, proposer, pending], 'rule', context)

    expect(sorted.map((policy) => policy.type)).toEqual(['recovery', 'proposer', 'spending-limit'])
  })

  it('should, when sorting by status, put pending first, then unenforced, then active', () => {
    const recovery = asActivePolicy(mockRecoveryPolicy())
    const proposer = asActivePolicy(mockProposerPolicy())
    const pending = mockPendingPolicy()
    const unenforced = asActivePolicy(mockUnenforcedPolicy())

    const sorted = sortPolicies([recovery, proposer, pending, unenforced], 'status', context)

    expect(sorted.map(getPolicyStatus)).toEqual(['pending', 'unenforced', 'active', 'active'])
  })

  it('should, when sorting by status, put blocked and partially blocked spending limits with the failed rows', () => {
    const active = asActivePolicy(mockSpendingLimitPolicy())
    const pending = mockPendingPolicy()
    const blocked = mockBlockedSpendingLimit()
    const partiallyBlocked = mockPartiallyBlockedSpendingLimit()
    const unenforced = asActivePolicy(mockUnenforcedPolicy())

    const sorted = sortPolicies([active, blocked, pending, partiallyBlocked, unenforced], 'status', context)

    expect(sorted.map(getPolicyStatus)).toEqual(['pending', 'blocked', 'partially-blocked', 'unenforced', 'active'])
  })

  it('should read a proposer grant that never took effect as not activated, and sort it with the unenforced', () => {
    const notActivated = asActivePolicy(mockProposerPolicy({ enabled: false }))
    const active = asActivePolicy(mockProposerPolicy())
    const pending = mockPendingPolicy()

    const sorted = sortPolicies([active, pending, notActivated], 'status', context)

    expect(sorted.map(getPolicyStatus)).toEqual(['pending', 'not-activated', 'active'])
  })

  it('should, when sorting by status, put an activating row on top, before the pending ones', () => {
    const active = asActivePolicy(mockSpendingLimitPolicy())
    const activating = mockActivatingPolicy({ id: 'activating' })
    const pending = mockPendingPolicy()

    const sorted = sortPolicies([active, pending, activating], 'status', context)

    expect(sorted).toEqual([activating, pending, active])
  })

  it.each(['rule', 'appliesTo', 'network'] as const)(
    'should, when sorting by %s, keep the processing rows of every type on top',
    (sort) => {
      const recovery = asActivePolicy(mockRecoveryPolicy({ safe: MOCK_SAFES.payroll }))
      const activatingSpendingLimit = mockActivatingPolicy({ id: 'activating', safe: MOCK_SAFES.grants })
      const processingAllowlist: PendingAllowlistPolicy = {
        ...mockPendingAllowlist({ safe: MOCK_SAFES.grants }),
        status: 'activating',
      }

      const sorted = sortPolicies([recovery, processingAllowlist, activatingSpendingLimit], sort, context)

      expect(sorted).toEqual([processingAllowlist, activatingSpendingLimit, recovery])
    },
  )

  it('should, when two policies share a status, keep the order they arrived in', () => {
    const recovery = asActivePolicy(mockRecoveryPolicy())
    const proposer = asActivePolicy(mockProposerPolicy())

    const sorted = sortPolicies([recovery, proposer], 'status', context)

    expect(sorted.map((policy) => policy.type)).toEqual(['recovery', 'proposer'])
  })

  it('should, when sorting by applies to, put named Safes first by name, then the rest by address', () => {
    const treasury = asActivePolicy(mockSpendingLimitPolicy({ id: 'treasury', safe: MOCK_SAFES.treasury }))
    const payroll = asActivePolicy(mockSpendingLimitPolicy({ id: 'payroll', safe: MOCK_SAFES.payroll }))
    const grants = asActivePolicy(mockSpendingLimitPolicy({ id: 'grants', safe: MOCK_SAFES.grants }))
    const names: Record<string, string> = {
      [MOCK_SAFES.treasury.address]: 'Treasury',
      [MOCK_SAFES.grants.address]: 'Grants',
    }

    const sorted = sortPolicies([treasury, payroll, grants], 'appliesTo', {
      ...context,
      getSafeName: (safe) => names[safe.address] ?? '',
    })

    expect(sorted.map((policy) => policy.id)).toEqual(['grants', 'treasury', 'payroll'])
  })

  it('should, when sorting by network, order the policies by chain name', () => {
    const sepolia = asActivePolicy(mockSpendingLimitPolicy({ id: 'sepolia', safe: MOCK_SAFES.grants }))
    const polygon = asActivePolicy(mockSpendingLimitPolicy({ id: 'polygon', safe: MOCK_SAFES.payroll }))
    const ethereum = asActivePolicy(mockSpendingLimitPolicy({ id: 'ethereum', safe: MOCK_SAFES.treasury }))

    const sorted = sortPolicies([sepolia, polygon, ethereum], 'network', context)

    expect(sorted.map((policy) => policy.id)).toEqual(['ethereum', 'polygon', 'sepolia'])
  })

  it('should, when called, leave the given list unchanged', () => {
    const policies = [asActivePolicy(mockProposerPolicy()), asActivePolicy(mockRecoveryPolicy())]

    sortPolicies(policies, 'rule', context)

    expect(policies.map((policy) => policy.type)).toEqual(['proposer', 'recovery'])
  })
})

describe('getPolicyStatus', () => {
  it('should read a failed pending allowlist as failed', () => {
    expect(getPolicyStatus(mockFailedAllowlist())).toBe('failed')
  })
})

describe('sortPolicies with allowlist statuses', () => {
  it('should, when sorting by status, put the allowlists that need the user first, then in delay, then expired, then active', () => {
    const active = mockActiveAllowlist()
    const expired = mockExpiredRequestAllowlist('update')
    const inDelay = mockAllowlistChangePending()
    const readyToApply = mockReadyToApplyAllowlist('update')
    const states: Record<string, AllowlistState> = {
      [active.id]: 'active',
      [expired.id]: 'edit-expired',
      [inDelay.id]: 'edit-in-delay',
      [readyToApply.id]: 'edit-ready-to-apply',
    }

    const sorted = sortPolicies([active, expired, inDelay, readyToApply], 'status', {
      ...context,
      getAllowlistState: (policy) => states[policy.id],
    })

    expect(sorted).toEqual([readyToApply, inDelay, expired, active])
  })

  it('should, when sorting by status, put a partly enforced allowlist with the ones that need the user, before the unenforced and active ones', () => {
    const active = mockActiveAllowlist()
    const unenforced = mockUnenforcedAllowlist()
    const partlyEnforced = mockPartlyEnabledAllowlist('module')
    const states: Record<string, AllowlistState> = {
      [active.id]: 'active',
      [unenforced.id]: 'unenforced',
      [partlyEnforced.id]: 'partly-enforced',
    }

    const sorted = sortPolicies([active, unenforced, partlyEnforced], 'status', {
      ...context,
      getAllowlistState: (policy) => states[policy.id],
    })

    expect(sorted).toEqual([partlyEnforced, unenforced, active])
  })

  it('should, when sorting by status, put a processing allowlist on top with the activating rows, and a guard removal with the pending ones', () => {
    const awaitingGuardRemoval = mockAllowlistAwaitingGuardRemoval()
    const processing: PendingAllowlistPolicy = { ...mockPendingAllowlist(), status: 'activating' }
    const activeSpendingLimit = asActivePolicy(mockSpendingLimitPolicy())
    const activating = mockActivatingPolicy({ id: 'activating' })
    const pending = mockPendingPolicy()
    const states: Record<string, AllowlistState> = {
      [awaitingGuardRemoval.id]: 'guard-removal-pending',
      [processing.id]: 'processing',
    }

    const sorted = sortPolicies(
      [activeSpendingLimit, processing, activating, awaitingGuardRemoval, pending],
      'status',
      {
        ...context,
        getAllowlistState: (policy) => states[policy.id],
      },
    )

    expect(sorted).toEqual([processing, activating, awaitingGuardRemoval, pending, activeSpendingLimit])
  })

  it('should, when sorting by status, put a queued cancel with the rows that need the user, whether it waits for signatures or for execution', () => {
    const active = mockActiveAllowlist()
    const expired = mockExpiredRequestAllowlist('update')
    const inDelay = mockAllowlistChangePending()
    const cancelPending = mockAllowlistCancel(inDelay)
    const cancelReady = mockAllowlistCancel(mockAllowlistRemovalScheduled(), { confirmationsSubmitted: 2 })
    const states: Record<string, AllowlistState> = {
      [active.id]: 'active',
      [expired.id]: 'edit-expired',
      [inDelay.id]: 'edit-in-delay',
      [cancelPending.id]: 'cancel-pending',
      [cancelReady.id]: 'cancel-ready-to-execute',
    }

    const sorted = sortPolicies([active, expired, inDelay, cancelPending, cancelReady], 'status', {
      ...context,
      getAllowlistState: (policy) => states[policy.id],
    })

    expect(sorted).toEqual([cancelPending, cancelReady, inDelay, expired, active])
  })

  it('should, when sorting by status, put a processing cancel on top, before the rows that need the user', () => {
    const readyToApply = mockReadyToApplyAllowlist('update')
    const pending = mockPendingPolicy()
    const processingCancel: PendingAllowlistPolicy = {
      ...mockAllowlistCancel(mockAllowlistChangePending()),
      status: 'activating',
    }
    const states: Record<string, AllowlistState> = {
      [readyToApply.id]: 'edit-ready-to-apply',
      [processingCancel.id]: 'processing',
    }

    const sorted = sortPolicies([readyToApply, pending, processingCancel], 'status', {
      ...context,
      getAllowlistState: (policy) => states[policy.id],
    })

    expect(sorted).toEqual([processingCancel, readyToApply, pending])
  })
})
