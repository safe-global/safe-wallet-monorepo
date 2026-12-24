import { faker } from '@faker-js/faker'
import type {
  PendingDelayedGuardPoliciesDto,
  SpacePoliciesGetPendingPoliciesV1ApiResponse,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { renderHook } from '@/tests/test-utils'
import {
  createInvalidateRootTx,
  createRequestConfigurationTx,
  createRequestConfigurationTxs,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useSpacePoliciesGetPendingPoliciesV1Query } from '@/store/api/gateway/spacePolicies'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { useHeldRequests } from '../useHeldRequests'

jest.mock('@/store/api/gateway/spacePolicies', () => ({ useSpacePoliciesGetPendingPoliciesV1Query: jest.fn() }))
jest.mock('../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: jest.fn() }))

const CHAIN_ID = '11155111'
const SAFE = faker.finance.ethereumAddress()
const GUARD = faker.finance.ethereumAddress()

const delayedChange = (change: Partial<PendingDelayedGuardPoliciesDto>): PendingDelayedGuardPoliciesDto => ({
  kind: 'delayed-guard-policies',
  status: 'pending-application',
  safe: { chainId: CHAIN_ID, address: SAFE },
  guard: GUARD,
  root: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  configurations: null,
  readyAt: faker.number.int({ min: 1, max: 2_000_000_000 }),
  expiresAt: faker.number.int({ min: 1, max: 2_000_000_000 }),
  transaction: null,
  createdAt: null,
  requestedAt: null,
  ...change,
})

const mockPendingChanges = (result: { currentData?: SpacePoliciesGetPendingPoliciesV1ApiResponse; error?: unknown }) =>
  jest.mocked(useSpacePoliciesGetPendingPoliciesV1Query).mockReturnValue(result as never)

describe('useHeldRequests', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useCurrentSpaceId).mockReturnValue(faker.string.uuid())
  })

  it('should, when the guard holds a requested change for the Safe, return its root', () => {
    const requested = delayedChange({ status: 'pending-application' })
    const signing = delayedChange({ status: 'application-in-signing' })
    mockPendingChanges({ currentData: [requested, signing] })

    const { result } = renderHook(() => useHeldRequests(CHAIN_ID, SAFE, GUARD))

    expect(result.current.roots).toEqual([requested.root, signing.root])
  })

  it('should, when a root has expired, have it requested again without invalidateRoot, unlike a root in its delay', () => {
    const expired = delayedChange({ status: 'expired' })
    const inDelay = delayedChange({ status: 'pending-application' })
    mockPendingChanges({ currentData: [expired, inDelay] })

    const { result } = renderHook(() => useHeldRequests(CHAIN_ID, SAFE, GUARD))

    expect(createRequestConfigurationTxs(GUARD, [expired.root], result.current.roots)).toEqual([
      createRequestConfigurationTx(GUARD, expired.root),
    ])
    expect(createRequestConfigurationTxs(GUARD, [inDelay.root], result.current.roots)).toEqual([
      createInvalidateRootTx(GUARD, inDelay.root),
      createRequestConfigurationTx(GUARD, inDelay.root),
    ])
  })

  it('should, when a change is a draft, still in signing or on another guard, leave its root out', () => {
    mockPendingChanges({
      currentData: [
        delayedChange({ status: 'draft', guard: null, readyAt: null }),
        delayedChange({ status: 'configuration-in-signing', readyAt: null }),
        delayedChange({ guard: faker.finance.ethereumAddress() }),
      ],
    })

    const { result } = renderHook(() => useHeldRequests(CHAIN_ID, SAFE, GUARD))

    expect(result.current.roots).toEqual([])
  })

  it('should, when no guard is given, skip the read and return neither roots nor an error', () => {
    mockPendingChanges({ error: new Error('not read') })

    const { result } = renderHook(() => useHeldRequests(CHAIN_ID, SAFE, undefined))

    expect(useSpacePoliciesGetPendingPoliciesV1Query).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true }),
    )
    expect(result.current).toEqual({ roots: undefined, error: undefined })
  })

  it('should, when CGW fails, return the error and no roots', () => {
    const error = new Error('CGW down')
    mockPendingChanges({ error })

    const { result } = renderHook(() => useHeldRequests(CHAIN_ID, SAFE, GUARD))

    expect(result.current).toEqual({ roots: undefined, error })
  })
})
