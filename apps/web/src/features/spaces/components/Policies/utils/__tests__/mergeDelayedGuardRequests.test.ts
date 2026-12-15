import { faker } from '@faker-js/faker'
import { AbiCoder, getAddress } from 'ethers'
import type { PolicyConfigurationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type {
  PolicyEnforcement,
  PolicySafe,
  PolicyTokenInfo,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { buildAllowlistRemovalConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import { mockActiveAllowlist, mockAllowlistAwaitingGuardRemoval } from '../../../../public/utils/allowlistPolicies'
import type { ConfigurationRequestDto } from '@/store/api/gateway/spacePolicies'
import { mergeDelayedGuardRequests } from '../mapDelayedGuardRequests'
import {
  mockConfigurationRequest,
  mockExecutedTransaction,
  mockLinkedTransaction,
} from '../../mocks/configurationRequests'

const encodeErc20TransferPolicyData = (recipients: string[]): string =>
  AbiCoder.defaultAbiCoder().encode(
    ['tuple(address recipient, uint8 permission)[]'],
    [recipients.map((recipient) => [recipient, 2])],
  )

const resolveToken = (_: string, address: string): PolicyTokenInfo => ({
  address,
  symbol: 'TKN',
  decimals: 18,
  logoUri: null,
})

/** A request on the guard of `row`, so it changes that guard's allowlist. */
const makeRequest = (
  { safe, enforcement }: { safe: PolicySafe; enforcement?: PolicyEnforcement },
  overrides: Partial<ConfigurationRequestDto> = {},
): ConfigurationRequestDto =>
  mockConfigurationRequest({
    safe,
    ...(enforcement?.via === 'guard' && { guard: enforcement.guardAddress }),
    configurations: [
      {
        target: faker.finance.ethereumAddress(),
        selector: '0xa9059cbb',
        operation: 0,
        policy: faker.finance.ethereumAddress(),
        data: encodeErc20TransferPolicyData([faker.finance.ethereumAddress()]),
      },
    ],
    requestedAt: null,
    ...overrides,
  })

/** Still in signing: not requested on chain yet. */
const queued = (): Partial<ConfigurationRequestDto> => ({
  status: 'queued',
  readyAt: null,
  expiresAt: null,
  transactions: { request: mockLinkedTransaction(), apply: [], cancel: [] },
})

const removalConfiguration = (safeAddress: string, policy: string): PolicyConfigurationDto => ({
  target: safeAddress,
  selector: '0xe19a9dd9',
  operation: 0,
  policy,
  data: '0x',
})

describe('mergeDelayedGuardRequests', () => {
  it('should, when the Safe has a live allowlist, show a waiting request on a row of its own after the live one, with the resulting entries and its changes', () => {
    const live = mockActiveAllowlist()
    const recipient = faker.finance.ethereumAddress()
    const token = faker.finance.ethereumAddress()
    const request = makeRequest(live, {
      configurations: [
        {
          target: token,
          selector: '0xa9059cbb',
          operation: 0,
          policy: faker.finance.ethereumAddress(),
          data: encodeErc20TransferPolicyData([recipient]),
        },
      ],
    })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: request.safeTxHash,
        status: 'active',
        data: {
          entries: [
            ...live.data.entries,
            { token: resolveToken('', token), recipients: [{ account: getAddress(recipient), permission: 'ALWAYS' }] },
          ],
          baseline: live.data.entries,
        },
        scheduledChange: {
          operation: 'update',
          appliesAt: 1_800_000_000,
          expiresAt: 1_800_604_800,
          root: request.root,
        },
      }),
    ])
    expect(applyRequests.get(request.safeTxHash)).toMatchObject({ guardAddress: request.guard })
  })

  it("should, when a waiting request binds the Safe's setGuard, show the removal on a row of its own that leaves no entry of the live ones", () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live, {
      configurations: [removalConfiguration(live.safe.address, faker.finance.ethereumAddress())],
    })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: request.safeTxHash,
        status: 'active',
        data: { entries: [], baseline: live.data.entries },
        scheduledChange: {
          operation: 'remove',
          appliesAt: 1_800_000_000,
          expiresAt: 1_800_604_800,
          root: request.root,
        },
      }),
    ])
    expect(applyRequests.get(request.safeTxHash)).toMatchObject({ guardAddress: request.guard })
  })

  it('should, when a removal is still in signing, show it as a queued request on a row of its own that leaves no entry of the live ones', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live, {
      ...queued(),
      configurations: [removalConfiguration(live.safe.address, faker.finance.ethereumAddress())],
    })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: request.safeTxHash,
        status: 'pending',
        operation: 'remove',
        step: 'request',
        root: request.root,
        data: { entries: [], baseline: live.data.entries },
      }),
    ])
  })

  it('should, when a removal waits with its one root, show one removal row whose apply replays the deletes and the rules that let the guard come off', () => {
    const live = mockActiveAllowlist()
    const configurations = buildAllowlistRemovalConfigurations({
      chainId: '11155111',
      safeAddress: live.safe.address,
      rules: [
        { tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] },
        { tokenAddress: ZERO_ADDRESS, recipients: [faker.finance.ethereumAddress()] },
      ],
    })
    const request = makeRequest(live, { configurations })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: request.safeTxHash,
        data: { entries: [], baseline: live.data.entries },
        scheduledChange: expect.objectContaining({ operation: 'remove', root: request.root }),
      }),
    ])
    expect([...applyRequests.keys()]).toEqual([request.safeTxHash])
    expect(applyRequests.get(request.safeTxHash)?.configurations).toEqual(configurations)
  })

  it('should, when a request is on another guard of the Safe, add it as a first allowlist after the rows, apart from the live one', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest({ safe: live.safe })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: request.safeTxHash,
        enforcement: { via: 'guard', guardAddress: request.guard },
        scheduledChange: expect.objectContaining({ operation: 'create' }),
      }),
    ])
    expect(policies[1].data).not.toHaveProperty('baseline')
  })

  it('should, when the Safe has no live allowlist, add a first allowlist as a row of its own', () => {
    const safe = { chainId: '11155111', address: faker.finance.ethereumAddress() }
    const request = makeRequest({ safe })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [], resolveToken)

    expect(policies).toEqual([
      expect.objectContaining({
        id: request.safeTxHash,
        status: 'active',
        scheduledChange: expect.objectContaining({ operation: 'create' }),
      }),
    ])
    expect(policies[0].data).not.toHaveProperty('changes')
    expect(applyRequests.get(policies[0].id)).toBeDefined()
  })

  it('should, when the applied removal waits for its guard removal, add a new request as a first allowlist on a row of its own', () => {
    const awaiting = mockAllowlistAwaitingGuardRemoval()
    const request = makeRequest(awaiting)

    const { policies } = mergeDelayedGuardRequests([request], [awaiting], resolveToken)

    expect(policies).toEqual([
      awaiting,
      expect.objectContaining({
        id: request.safeTxHash,
        scheduledChange: expect.objectContaining({ operation: 'create' }),
      }),
    ])
  })

  it('should, when an expired request and a new one in signing wait on the same Safe, list each on a row of its own', () => {
    const live = mockActiveAllowlist()
    const expired = makeRequest(live, { status: 'expired', readyAt: 1_700_000_000, expiresAt: 1_700_604_800 })
    const requestedAgain = makeRequest(live, queued())

    const { policies } = mergeDelayedGuardRequests([expired, requestedAgain], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({ id: expired.safeTxHash, status: 'active' }),
      expect.objectContaining({
        id: requestedAgain.safeTxHash,
        status: 'pending',
        step: 'request',
        root: requestedAgain.root,
      }),
    ])
  })

  it('should, when a queued update unbinds a token of the live allowlist, leave it out of the entries and keep it in the baseline', () => {
    const live = mockActiveAllowlist()
    const [usdc, usdt] = live.data.entries
    const request = makeRequest(live, {
      ...queued(),
      configurations: [
        {
          target: usdc.token.address,
          selector: '0xa9059cbb',
          operation: 0,
          policy: faker.finance.ethereumAddress(),
          data: AbiCoder.defaultAbiCoder().encode(
            ['tuple(address recipient, uint8 permission)[]'],
            [usdc.recipients.slice(1).map(({ account }) => [account, 0])],
          ),
        },
        {
          target: usdc.token.address,
          selector: '0xa9059cbb',
          operation: 0,
          policy: '0x0000000000000000000000000000000000000000',
          data: '0x',
        },
      ],
    })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: request.safeTxHash,
        status: 'pending',
        operation: 'update',
        data: { entries: [usdt], baseline: live.data.entries },
      }),
    ])
  })

  it('should, when the Safe has a live allowlist, show a queued apply as a pending update on the row of its request', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live, {
      status: 'ready',
      transactions: { request: mockExecutedTransaction(), apply: [mockLinkedTransaction()], cancel: [] },
    })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: request.safeTxHash,
        status: 'pending',
        operation: 'update',
        step: 'apply',
      }),
    ])
  })

  it('should date each request of a Safe from its own fields, not from another request of that Safe', () => {
    const live = mockActiveAllowlist()
    const first = makeRequest(live, {
      requestedAt: 1_799_000_000,
      readyAt: 1_799_086_400,
      expiresAt: 1_799_691_200,
    })
    const second = makeRequest(live, {
      requestedAt: 1_799_500_000,
      readyAt: 1_799_586_400,
      expiresAt: 1_800_191_200,
    })

    const { policies } = mergeDelayedGuardRequests([first, second], [live], resolveToken)

    expect(policies.slice(1)).toEqual([
      expect.objectContaining({
        id: first.safeTxHash,
        scheduledChange: expect.objectContaining({
          requestedAt: 1_799_000_000,
          appliesAt: 1_799_086_400,
          expiresAt: 1_799_691_200,
        }),
      }),
      expect.objectContaining({
        id: second.safeTxHash,
        scheduledChange: expect.objectContaining({
          requestedAt: 1_799_500_000,
          appliesAt: 1_799_586_400,
          expiresAt: 1_800_191_200,
        }),
      }),
    ])
  })

  it('should, when no request is waiting, return the active rows as they are', () => {
    const live = mockActiveAllowlist()

    const { policies, applyRequests } = mergeDelayedGuardRequests([], [live], resolveToken)

    expect(policies).toEqual([live])
    expect(applyRequests.size).toBe(0)
  })
})
