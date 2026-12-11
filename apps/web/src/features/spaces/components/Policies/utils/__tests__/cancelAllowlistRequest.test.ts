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

const makeRoot = (): string => faker.string.hexadecimal({ length: 64, casing: 'lower' })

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
    const root = makeRoot()

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistChangePending(), root))

    expect(request).toEqual({ change: 'edit', root, configurations: undefined, nonce: undefined })
  })

  it('should invalidate the one root of the removal, when a removal waits to be applied', () => {
    const root = makeRoot()

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistRemovalScheduled(), root))

    expect(request).toEqual({ change: 'removal', root, configurations: undefined, nonce: undefined })
  })

  it('should carry what the server stored for the root, when a removal waits to be applied', () => {
    const configurations = [makeConfiguration()]

    const request = getCancelAllowlistRequest(withRoot(mockAllowlistRemovalScheduled(), makeRoot()), configurations)

    expect(request?.configurations).toBe(configurations)
  })

  it('should take the nonce of the apply, when the apply of an edit is queued', () => {
    const root = makeRoot()
    const queuedApply = mockPendingAllowlist({ operation: 'update', step: 'apply', root, nonce: 57 })

    const request = getCancelAllowlistRequest(queuedApply)

    expect(request).toEqual({ change: 'edit', root, configurations: undefined, nonce: 57 })
  })

  it('should invalidate the one root of the removal at the nonce of the apply, when the apply of a removal is queued', () => {
    const root = makeRoot()
    const queuedApply = mockPendingAllowlist({ operation: 'remove', step: 'apply', root, nonce: 12 })

    const request = getCancelAllowlistRequest(queuedApply)

    expect(request).toEqual({ change: 'removal', root, configurations: undefined, nonce: 12 })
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

  it('should wait, while the request with the invalidated root is still listed', () => {
    const request = delayedGuardRequest(workspace)

    expect(isCancelAwaitingServe([request], safe, request.root.toUpperCase().replace('0X', '0x'))).toBe(true)
  })

  it('should not wait, once no listed request has the invalidated root', () => {
    expect(isCancelAwaitingServe([delayedGuardRequest(workspace)], safe, makeRoot())).toBe(false)
  })

  it('should not wait, when nothing is listed', () => {
    expect(isCancelAwaitingServe([], safe, makeRoot())).toBe(false)
  })

  it('should not wait for a request with the same root on another Safe', () => {
    const request = delayedGuardRequest(workspace)
    const otherSafe = { chainId: safe.chainId, address: faker.finance.ethereumAddress() }

    expect(isCancelAwaitingServe([request], otherSafe, request.root)).toBe(false)
  })
})
