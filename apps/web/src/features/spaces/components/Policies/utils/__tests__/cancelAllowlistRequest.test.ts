import { faker } from '@faker-js/faker'
import {
  mockActivatingAllowlist,
  mockActiveAllowlist,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockPendingAllowlist,
  mockProcessingAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { describeCancelledRoot, getCancelAllowlistRequest, getQueuedCancelRequest } from '../cancelAllowlistRequest'
import { mockConfigurationRoot } from '../../mocks/configurationRoot'

const makeConfiguration = (): PolicyConfiguration => ({
  target: faker.finance.ethereumAddress(),
  selector: '0xa9059cbb',
  operation: 0,
  policy: faker.finance.ethereumAddress(),
  data: '0x',
})

const withRoot = <T extends { scheduledChange?: object }>(policy: T, root: string): T => ({
  ...policy,
  scheduledChange: { ...policy.scheduledChange, root },
})

describe('getCancelAllowlistRequest', () => {
  it('should invalidate the root of the edit, when an edit waits to be applied', () => {
    const root = mockConfigurationRoot()

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistChangePending(), root))

    expect(request).toEqual({ change: 'edit', root, configurations: undefined, nonce: undefined })
  })

  it('should invalidate the one root of the removal, when a removal waits to be applied', () => {
    const root = mockConfigurationRoot()

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistRemovalScheduled(), root))

    expect(request).toEqual({ change: 'removal', root, configurations: undefined, nonce: undefined })
  })

  it('should carry what the server stored for the root, when a removal waits to be applied', () => {
    const configurations = [makeConfiguration()]

    const request = getCancelAllowlistRequest(
      withRoot(mockAllowlistRemovalScheduled(), mockConfigurationRoot()),
      configurations,
    )

    expect(request?.configurations).toBe(configurations)
  })

  it('should take the nonce of the apply, when the apply of an edit is queued', () => {
    const root = mockConfigurationRoot()
    const queuedApply = mockPendingAllowlist({ operation: 'update', step: 'apply', root, nonce: 57 })

    const request = getCancelAllowlistRequest(queuedApply)

    expect(request).toEqual({ change: 'edit', root, configurations: undefined, nonce: 57 })
  })

  it('should invalidate the one root of the removal at the nonce of the apply, when the apply of a removal is queued', () => {
    const root = mockConfigurationRoot()
    const queuedApply = mockPendingAllowlist({ operation: 'remove', step: 'apply', root, nonce: 12 })

    const request = getCancelAllowlistRequest(queuedApply)

    expect(request).toEqual({ change: 'removal', root, configurations: undefined, nonce: 12 })
  })

  it('should cancel nothing, when the root of the requested change is not known', () => {
    expect(getCancelAllowlistRequest(mockAllowlistChangePending())).toBeUndefined()
  })

  it.each([
    ['waits to be applied', withRoot(mockActivatingAllowlist(), mockConfigurationRoot())],
    [
      'has its apply queued',
      mockPendingAllowlist({ operation: 'create', step: 'apply', root: mockConfigurationRoot() }),
    ],
  ])('should cancel nothing, when a new allowlist %s', (_, policy) => {
    expect(getCancelAllowlistRequest(policy)).toBeUndefined()
  })

  it('should cancel nothing, when the allowlist waits for no change', () => {
    expect(getCancelAllowlistRequest(mockActiveAllowlist())).toBeUndefined()
  })

  it('should cancel nothing, when the queued transaction is the request itself', () => {
    const queuedRequest = mockPendingAllowlist({ operation: 'update', step: 'request', root: mockConfigurationRoot() })

    expect(getCancelAllowlistRequest(queuedRequest)).toBeUndefined()
  })

  it('should cancel nothing, when the apply already executed', () => {
    const executedApply = mockProcessingAllowlist({ operation: 'update', step: 'apply', root: mockConfigurationRoot() })

    expect(getCancelAllowlistRequest(executedApply)).toBeUndefined()
  })
})

describe('getQueuedCancelRequest', () => {
  it('should, when the queued cancel stops an edit, name the edit and the root it withdraws', () => {
    const root = mockConfigurationRoot()
    const cancel = mockAllowlistCancel(mockAllowlistChangePending(), { operation: 'update', root })

    const request = getQueuedCancelRequest(cancel)

    expect(request).toEqual({ change: 'edit', root, configurations: undefined })
  })

  it('should, when the queued cancel stops a removal, name the removal', () => {
    const root = mockConfigurationRoot()
    const cancel = mockAllowlistCancel(mockAllowlistRemovalScheduled(), { operation: 'remove', root })

    const request = getQueuedCancelRequest(cancel)

    expect(request).toEqual({ change: 'removal', root, configurations: undefined })
  })

  it('should, when the queued cancel stops the request of a first allowlist, name it an edit', () => {
    const cancel = mockAllowlistCancel(mockActivatingAllowlist(), { operation: 'create' })

    expect(getQueuedCancelRequest(cancel)?.change).toBe('edit')
  })

  it('should carry what the server stored for the root, so the review can list the rules the cancel withdraws', () => {
    const configurations = [makeConfiguration()]
    const cancel = mockAllowlistCancel(mockAllowlistChangePending())

    const request = getQueuedCancelRequest(cancel, configurations)

    expect(request?.configurations).toBe(configurations)
  })

  it('should return nothing, when the root that the cancel withdraws is not known', () => {
    const cancel = mockAllowlistCancel(mockAllowlistChangePending(), { root: undefined })

    expect(getQueuedCancelRequest(cancel)).toBeUndefined()
  })
})

describe('describeCancelledRoot', () => {
  it.each([
    ['edit', 'Root of the edit'],
    ['removal', 'Root of the removal'],
  ] as const)('should, when the cancel invalidates the root of the %s, name it "%s"', (change, label) => {
    const root = mockConfigurationRoot()

    expect(describeCancelledRoot({ root, change })(root)).toBe(label)
  })

  it('should, when the invalidated root differs from that of the change only in letter case, still name it', () => {
    const root = mockConfigurationRoot()

    const describeRoot = describeCancelledRoot({ root, change: 'edit' })

    expect(describeRoot(root.toUpperCase().replace('0X', '0x'))).toBe('Root of the edit')
  })

  it('should, when the cancel invalidates another root too, give that one no name', () => {
    const describeRoot = describeCancelledRoot({ root: mockConfigurationRoot(), change: 'edit' })

    expect(describeRoot(mockConfigurationRoot())).toBeUndefined()
  })
})
