import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import {
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockPendingAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import { isAllowlistChangeServed } from '../allowlistChangeServed'

const ROOT = '0x1111111111111111111111111111111111111111111111111111111111111111'

describe('isAllowlistChangeServed', () => {
  it('should, when an executed setup has no live allowlist yet, say it is not served', () => {
    const setup = mockPendingAllowlist({ appliesOnExecution: true })

    expect(isAllowlistChangeServed(setup, [])).toBe(false)
  })

  it('should, when an executed setup shows as a live allowlist of its Safe, say it is served', () => {
    const live = mockActiveAllowlist()
    const setup = mockPendingAllowlist({ appliesOnExecution: true, safe: live.safe })

    expect(isAllowlistChangeServed(setup, [live])).toBe(true)
  })

  it('should, when the row of an executed request shows no waiting change yet, say it is not served', () => {
    const live = mockActiveAllowlist()
    const request = mockPendingAllowlist({ id: live.id, safe: live.safe, step: 'request', root: ROOT })

    expect(isAllowlistChangeServed(request, [live])).toBe(false)
  })

  it('should, when the row of an executed request waits out the delay of its root, say it is served', () => {
    const live = mockActiveAllowlist()
    const request = mockPendingAllowlist({ id: live.id, safe: live.safe, step: 'request', root: ROOT })
    const inDelay: Policy = { ...live, scheduledChange: { operation: 'update', appliesAt: 1_800_000_000, root: ROOT } }

    expect(isAllowlistChangeServed(request, [inDelay])).toBe(true)
  })

  it('should, when only an ended request under another id names the root of an executed request, say it is not served', () => {
    const live = mockActiveAllowlist()
    const request = mockPendingAllowlist({ safe: live.safe, step: 'request', root: ROOT })
    const cancelled: Policy = {
      ...live,
      id: 'earlier-request',
      scheduledChange: { operation: 'update', appliesAt: 1_700_000_000, root: ROOT, closedAs: 'cancelled' },
    }

    expect(isAllowlistChangeServed(request, [live, cancelled], 1_800_000_000_000)).toBe(false)
  })

  it('should, when the row of an executed request is listed in delay under its own id, say it is served', () => {
    const live = mockActiveAllowlist()
    const request = mockPendingAllowlist({ safe: live.safe, step: 'request', root: ROOT })
    const inDelay: Policy = {
      ...live,
      id: request.id,
      scheduledChange: { operation: 'update', appliesAt: 1_800_000_000 },
    }

    expect(isAllowlistChangeServed(request, [live, inDelay], 1_700_000_000_000)).toBe(true)
  })

  it('should, when only an ended change names the root of an executed apply, say it is served', () => {
    const live = mockActiveAllowlist()
    const apply = mockPendingAllowlist({ id: live.id, safe: live.safe, step: 'apply', root: ROOT })
    const applied: Policy = {
      ...live,
      id: 'request',
      scheduledChange: { operation: 'update', appliesAt: 1_700_000_000, root: ROOT, closedAs: 'applied' },
    }

    expect(isAllowlistChangeServed(apply, [live, applied], 1_800_000_000_000)).toBe(true)
  })

  it('should, when the row of an executed apply still offers to apply its root, say it is not served', () => {
    const live = mockActiveAllowlist()
    const apply = mockPendingAllowlist({ id: live.id, safe: live.safe, step: 'apply', root: ROOT })
    const readyToApply: Policy = {
      ...live,
      scheduledChange: { operation: 'update', appliesAt: 1_700_000_000, root: ROOT },
    }

    expect(isAllowlistChangeServed(apply, [readyToApply])).toBe(false)
  })

  it('should, when the row of an executed apply no longer names its root, say it is served', () => {
    const live = mockActiveAllowlist()
    const apply = mockPendingAllowlist({ id: live.id, safe: live.safe, step: 'apply', root: ROOT })

    expect(isAllowlistChangeServed(apply, [live])).toBe(true)
  })

  it('should, when the row of an executed guard removal still waits for the guard to come off, say it is not served', () => {
    const awaiting = mockAllowlistAwaitingGuardRemoval()
    const guardRemoval = mockPendingAllowlist({ id: awaiting.id, safe: awaiting.safe, step: 'remove-guard' })

    expect(isAllowlistChangeServed(guardRemoval, [awaiting])).toBe(false)
  })

  it('should, when the row of an executed guard removal still shows it queued, say it is not served', () => {
    const queued = mockPendingAllowlist({ step: 'remove-guard' })

    expect(isAllowlistChangeServed(queued, [queued])).toBe(false)
  })

  it('should, when the row of an executed guard removal reads removed, say it is served', () => {
    const guardRemoval = mockPendingAllowlist({ step: 'remove-guard' })
    const removed = {
      ...mockActiveAllowlist(),
      id: guardRemoval.id,
      safe: guardRemoval.safe,
      scheduledChange: { operation: 'remove', appliesAt: 1_800_000_000, closedAs: 'removed' },
    } as const

    expect(isAllowlistChangeServed(guardRemoval, [removed])).toBe(true)
  })

  it('should, when the Safe of an executed guard removal has no allowlist left, say it is served', () => {
    const guardRemoval = mockPendingAllowlist({ step: 'remove-guard' })

    expect(isAllowlistChangeServed(guardRemoval, [])).toBe(true)
  })
})
