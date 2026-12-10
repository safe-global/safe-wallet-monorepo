import { faker } from '@faker-js/faker'
import {
  mockActivatingAllowlist,
  mockActiveAllowlist,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockPendingAllowlist,
  mockProcessingAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { buildAllowlistWorkspace, delayedGuardRequest } from '../../mocks/allowlistWorkspace'
import { getCancelAllowlistRequest, isCancelAwaitingServe } from '../cancelAllowlistRequest'
import type { GuardRemovalCleanup } from '../mapDelayedGuardRequests'

const makeRoot = (): string => faker.string.hexadecimal({ length: 64, casing: 'lower' })

const makeConfiguration = (): PolicyConfiguration => ({
  target: faker.finance.ethereumAddress(),
  selector: '0xa9059cbb',
  operation: 0,
  policy: faker.finance.ethereumAddress(),
  data: '0x',
})

const makeCleanup = (): GuardRemovalCleanup => ({
  root: makeRoot(),
  configurations: [],
  readyAt: 1_800_000_000,
  expiresAt: 1_800_600_000,
})

const withRoot = <T extends { scheduledChange?: object }>(policy: T, root: string): T => ({
  ...policy,
  scheduledChange: { ...policy.scheduledChange, root },
})

describe('getCancelAllowlistRequest', () => {
  it('should invalidate the root of the edit alone, when an edit waits to be applied', () => {
    const root = makeRoot()

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistChangePending(), root))

    expect(request).toEqual({ change: 'edit', roots: [{ root, of: 'edit' }], nonce: undefined })
  })

  it('should ignore a clean-up, when the requested change is an edit', () => {
    const root = makeRoot()

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistChangePending(), root), makeCleanup())

    expect(request?.roots).toEqual([{ root, of: 'edit' }])
  })

  it('should invalidate the root of the removal and then the root of its clean-up, when a removal waits to be applied', () => {
    const root = makeRoot()
    const cleanup = makeCleanup()

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistRemovalScheduled(), root), cleanup)

    expect(request).toEqual({
      change: 'removal',
      roots: [
        { root, of: 'removal' },
        { root: cleanup.root, of: 'cleanup', configurations: cleanup.configurations },
      ],
      nonce: undefined,
    })
  })

  it('should carry what the server stored for each root, when a removal with a clean-up waits to be applied', () => {
    const configurations = [makeConfiguration()]
    const cleanup = { ...makeCleanup(), configurations: [makeConfiguration()] }

    const request = getCancelAllowlistRequest(
      withRoot(mockAllowlistRemovalScheduled(), makeRoot()),
      cleanup,
      configurations,
    )

    expect(request?.roots.map((root) => root.configurations)).toEqual([configurations, cleanup.configurations])
  })

  it('should invalidate the root of the removal alone, when its clean-up is not known', () => {
    const root = makeRoot()

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistRemovalScheduled(), root))

    expect(request?.roots).toEqual([{ root, of: 'removal' }])
  })

  it('should take the nonce of the apply, when the apply of an edit is queued', () => {
    const root = makeRoot()
    const queuedApply = mockPendingAllowlist({ operation: 'update', step: 'apply', root, nonce: 57 })

    const request = getCancelAllowlistRequest(queuedApply)

    expect(request).toEqual({ change: 'edit', roots: [{ root, of: 'edit' }], nonce: 57 })
  })

  it('should invalidate both roots at the nonce of the apply, when the apply of a removal is queued', () => {
    const root = makeRoot()
    const cleanup = makeCleanup()
    const queuedApply = mockPendingAllowlist({ operation: 'remove', step: 'apply', root, nonce: 12 })

    const request = getCancelAllowlistRequest(queuedApply, cleanup)

    expect(request).toEqual({
      change: 'removal',
      roots: [
        { root, of: 'removal' },
        { root: cleanup.root, of: 'cleanup', configurations: cleanup.configurations },
      ],
      nonce: 12,
    })
  })

  it('should cancel nothing, when the root of the requested change is not known', () => {
    expect(getCancelAllowlistRequest(mockAllowlistChangePending())).toBeUndefined()
  })

  it.each([
    ['waits to be applied', withRoot(mockActivatingAllowlist(), makeRoot())],
    ['has its apply queued', mockPendingAllowlist({ operation: 'create', step: 'apply', root: makeRoot() })],
  ])('should cancel nothing, when a new allowlist %s', (_, policy) => {
    expect(getCancelAllowlistRequest(policy)).toBeUndefined()
  })

  it('should cancel nothing, when the allowlist waits for no change', () => {
    expect(getCancelAllowlistRequest(mockActiveAllowlist())).toBeUndefined()
  })

  it('should cancel nothing, when the queued transaction is the request itself', () => {
    const queuedRequest = mockPendingAllowlist({ operation: 'update', step: 'request', root: makeRoot() })

    expect(getCancelAllowlistRequest(queuedRequest)).toBeUndefined()
  })

  it('should cancel nothing, when the apply already executed', () => {
    const executedApply = mockProcessingAllowlist({ operation: 'update', step: 'apply', root: makeRoot() })

    expect(getCancelAllowlistRequest(executedApply)).toBeUndefined()
  })
})

describe('isCancelAwaitingServe', () => {
  const workspace = buildAllowlistWorkspace()
  const safe = { chainId: workspace.safe.chainId, address: workspace.safe.address.value }

  it('should wait, while a request with an invalidated root is still listed', () => {
    const request = delayedGuardRequest(workspace)

    expect(isCancelAwaitingServe([request], safe, [makeRoot(), request.root.toUpperCase().replace('0X', '0x')])).toBe(
      true,
    )
  })

  it('should not wait, once no listed request has an invalidated root', () => {
    expect(isCancelAwaitingServe([delayedGuardRequest(workspace)], safe, [makeRoot()])).toBe(false)
  })

  it('should not wait, when nothing is listed', () => {
    expect(isCancelAwaitingServe([], safe, [makeRoot()])).toBe(false)
  })

  it('should not wait for a request with the same root on another Safe', () => {
    const request = delayedGuardRequest(workspace)
    const otherSafe = { chainId: safe.chainId, address: faker.finance.ethereumAddress() }

    expect(isCancelAwaitingServe([request], otherSafe, [request.root])).toBe(false)
  })
})
