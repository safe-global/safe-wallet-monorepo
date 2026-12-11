import { faker } from '@faker-js/faker'
import { AbiCoder, getAddress } from 'ethers'
import type {
  PendingDelayedGuardPoliciesDto,
  PolicyConfigurationDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { buildAllowlistRemovalConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import { mockActiveAllowlist, mockAllowlistAwaitingGuardRemoval } from '../../../../public/utils/allowlistPolicies'
import { mergeDelayedGuardRequests } from '../mapDelayedGuardRequests'
import { toAllowlistChangeId } from '../mapAllowlists'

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

const makeRequest = (
  safe: { chainId: string; address: string },
  overrides: Partial<PendingDelayedGuardPoliciesDto> = {},
): PendingDelayedGuardPoliciesDto => ({
  kind: 'delayed-guard-policies',
  status: 'pending-application',
  safe,
  guard: faker.finance.ethereumAddress(),
  root: faker.string.hexadecimal({ length: 64 }),
  configurations: [
    {
      target: faker.finance.ethereumAddress(),
      selector: '0xa9059cbb',
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: encodeErc20TransferPolicyData([faker.finance.ethereumAddress()]),
    },
  ],
  readyAt: 1_800_000_000,
  expiresAt: 1_800_604_800,
  transaction: null,
  createdAt: null,
  ...overrides,
})

const removalConfiguration = (safeAddress: string, policy: string): PolicyConfigurationDto => ({
  target: safeAddress,
  selector: '0xe19a9dd9',
  operation: 0,
  policy,
  data: '0x',
})

const secondRootOfEarlierRemoval = (safeAddress: string): PolicyConfigurationDto[] =>
  ['0xe19a9dd9', '0xe068df37', '0xf08a0323'].map((selector) => ({
    target: safeAddress,
    selector,
    operation: 0,
    policy: ZERO_ADDRESS,
    data: '0x',
  }))

const queuedTransaction = () => ({
  safeTxHash: faker.string.hexadecimal({ length: 64 }),
  nonce: 3,
  confirmations: 1,
  confirmationsRequired: 2,
  proposedAt: 1_800_100_000,
  proposer: null,
})

describe('mergeDelayedGuardRequests', () => {
  it('should, when the Safe has a live allowlist, show a waiting request on a row of its own after the live one, with the resulting entries and its changes', () => {
    const live = mockActiveAllowlist()
    const recipient = faker.finance.ethereumAddress()
    const token = faker.finance.ethereumAddress()
    const request = makeRequest(live.safe, {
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
        id: toAllowlistChangeId(live.safe),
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
    expect(applyRequests.get(toAllowlistChangeId(live.safe))).toMatchObject({ guardAddress: request.guard })
  })

  it("should, when a waiting request binds the Safe's setGuard, show the removal on a row of its own that leaves no entry of the live ones", () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live.safe, {
      configurations: [removalConfiguration(live.safe.address, faker.finance.ethereumAddress())],
    })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: toAllowlistChangeId(live.safe),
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
    expect(applyRequests.get(toAllowlistChangeId(live.safe))).toMatchObject({ guardAddress: request.guard })
  })

  it('should, when a removal is still in signing, show it as a queued request on a row of its own that leaves no entry of the live ones', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live.safe, {
      status: 'configuration-in-signing',
      transaction: queuedTransaction(),
      configurations: [removalConfiguration(live.safe.address, faker.finance.ethereumAddress())],
    })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: toAllowlistChangeId(live.safe),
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
    const request = makeRequest(live.safe, { configurations })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: toAllowlistChangeId(live.safe),
        data: { entries: [], baseline: live.data.entries },
        scheduledChange: expect.objectContaining({ operation: 'remove', root: request.root }),
      }),
    ])
    expect([...applyRequests.keys()]).toEqual([toAllowlistChangeId(live.safe)])
    expect(applyRequests.get(toAllowlistChangeId(live.safe))?.configurations).toEqual(configurations)
  })

  it('should, when an earlier removal still has its second root listed before the first, show the removal on the change row and nothing to apply for the second root', () => {
    const live = mockActiveAllowlist()
    const secondRoot = makeRequest(live.safe, { configurations: secondRootOfEarlierRemoval(live.safe.address) })
    const removal = makeRequest(live.safe, {
      configurations: [removalConfiguration(live.safe.address, faker.finance.ethereumAddress())],
    })

    const { policies, applyRequests } = mergeDelayedGuardRequests([secondRoot, removal], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: toAllowlistChangeId(live.safe),
        scheduledChange: expect.objectContaining({ operation: 'remove', root: removal.root }),
      }),
    ])
    expect(applyRequests.get(toAllowlistChangeId(live.safe))).toMatchObject({
      configurations: removal.configurations,
    })
  })

  it('should, when the applied removal waits for its guard removal, add no row for the second root of an earlier removal', () => {
    const awaiting = mockAllowlistAwaitingGuardRemoval()
    const secondRoot = makeRequest(awaiting.safe, { configurations: secondRootOfEarlierRemoval(awaiting.safe.address) })

    const { policies, applyRequests } = mergeDelayedGuardRequests([secondRoot], [awaiting], resolveToken)

    expect(policies).toEqual([awaiting])
    expect(applyRequests.size).toBe(0)
  })

  it('should, when the second root of an earlier removal has expired, add no row for it', () => {
    const live = mockActiveAllowlist()
    const secondRoot = makeRequest(live.safe, {
      status: 'expired',
      configurations: secondRootOfEarlierRemoval(live.safe.address),
    })

    const { policies, applyRequests } = mergeDelayedGuardRequests([secondRoot], [live], resolveToken)

    expect(policies).toEqual([live])
    expect(applyRequests.size).toBe(0)
  })

  it('should, when the Safe has no live allowlist, add a first allowlist as a row of its own', () => {
    const safe = { chainId: '11155111', address: faker.finance.ethereumAddress() }
    const request = makeRequest(safe)

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [], resolveToken)

    expect(policies).toEqual([
      expect.objectContaining({
        id: `${safe.chainId}:${safe.address}:${request.root}`,
        status: 'active',
        scheduledChange: expect.objectContaining({ operation: 'create' }),
      }),
    ])
    expect(policies[0].data).not.toHaveProperty('changes')
    expect(applyRequests.get(policies[0].id)).toBeDefined()
  })

  it('should, when an expired request and a new one in signing wait on the same Safe, show the new one on the change row', () => {
    const live = mockActiveAllowlist()
    const expired = makeRequest(live.safe, { status: 'expired', readyAt: 1_700_000_000, expiresAt: 1_700_604_800 })
    const requestedAgain = makeRequest(live.safe, {
      status: 'configuration-in-signing',
      readyAt: null,
      expiresAt: null,
      transaction: queuedTransaction(),
    })

    const { policies } = mergeDelayedGuardRequests([expired, requestedAgain], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: toAllowlistChangeId(live.safe),
        status: 'pending',
        step: 'request',
        root: requestedAgain.root,
      }),
    ])
  })

  it('should, when a queued update unbinds a token of the live allowlist, leave it out of the entries and keep it in the baseline', () => {
    const live = mockActiveAllowlist()
    const [usdc, usdt] = live.data.entries
    const request = makeRequest(live.safe, {
      status: 'configuration-in-signing',
      transaction: queuedTransaction(),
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
        id: toAllowlistChangeId(live.safe),
        status: 'pending',
        operation: 'update',
        data: { entries: [usdt], baseline: live.data.entries },
      }),
    ])
  })

  it('should, when the Safe has a live allowlist, show a queued apply as a pending update on the change row', () => {
    const live = mockActiveAllowlist()

    const { policies } = mergeDelayedGuardRequests(
      [makeRequest(live.safe, { status: 'application-in-signing', transaction: queuedTransaction() })],
      [live],
      resolveToken,
    )

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: toAllowlistChangeId(live.safe),
        status: 'pending',
        operation: 'update',
        step: 'apply',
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
