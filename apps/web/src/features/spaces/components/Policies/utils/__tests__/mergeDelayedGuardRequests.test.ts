import { faker } from '@faker-js/faker'
import { AbiCoder, getAddress } from 'ethers'
import type {
  PendingDelayedGuardPoliciesDto,
  PendingPolicyConfigurationDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { buildAllowlistRemovalConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  POLICY_GUARD,
} from '../../../../public/utils/allowlistPolicies'
import { erc20TokenMetadataBuilder } from '@/tests/builders/tokens'
import { mergeDelayedGuardRequests, toAllowlistRequestId } from '../mapDelayedGuardRequests'

const encodeErc20TransferPolicyData = (recipients: string[]): string =>
  AbiCoder.defaultAbiCoder().encode(
    ['tuple(address recipient, uint8 permission)[]'],
    [recipients.map((recipient) => [recipient, 2])],
  )

const nativeToken: PolicyTokenInfo = { address: ZERO_ADDRESS, symbol: 'ETH', decimals: 18, logoUri: null }
const resolveNativeToken = (): PolicyTokenInfo => nativeToken

const makeRequest = (
  safe: { chainId: string; address: string },
  overrides: Partial<PendingDelayedGuardPoliciesDto> = {},
): PendingDelayedGuardPoliciesDto => ({
  kind: 'delayed-guard-policies',
  status: 'pending-application',
  safe,
  guard: POLICY_GUARD,
  root: faker.string.hexadecimal({ length: 64 }),
  configurations: [
    {
      target: faker.finance.ethereumAddress(),
      selector: '0xa9059cbb',
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: encodeErc20TransferPolicyData([faker.finance.ethereumAddress()]),
      tokenMetadata: null,
    },
  ],
  readyAt: 1_800_000_000,
  expiresAt: 1_800_604_800,
  transaction: null,
  createdAt: null,
  requestedAt: null,
  ...overrides,
})

const removalConfiguration = (safeAddress: string, policy: string): PendingPolicyConfigurationDto => ({
  target: safeAddress,
  selector: '0xe19a9dd9',
  operation: 0,
  policy,
  data: '0x',
  tokenMetadata: null,
})

const rowIdOf = ({ safe, guard, root }: PendingDelayedGuardPoliciesDto): string =>
  toAllowlistRequestId(safe, guard ?? '', root)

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
    const tokenMetadata = erc20TokenMetadataBuilder().build()
    const request = makeRequest(live.safe, {
      configurations: [
        {
          target: tokenMetadata.address,
          selector: '0xa9059cbb',
          operation: 0,
          policy: faker.finance.ethereumAddress(),
          data: encodeErc20TransferPolicyData([recipient]),
          tokenMetadata,
        },
      ],
    })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [live], resolveNativeToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: rowIdOf(request),
        status: 'active',
        data: {
          entries: [
            ...live.data.entries,
            {
              token: {
                address: tokenMetadata.address,
                symbol: tokenMetadata.symbol,
                decimals: tokenMetadata.decimals,
                logoUri: tokenMetadata.logoUri,
              },
              recipients: [{ account: getAddress(recipient), permission: 'ALWAYS' }],
            },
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
    expect(applyRequests.get(rowIdOf(request))).toMatchObject({ guardAddress: request.guard })
  })

  it("should, when a waiting request binds the Safe's setGuard, show the removal on a row of its own that leaves no entry of the live ones", () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live.safe, {
      configurations: [removalConfiguration(live.safe.address, faker.finance.ethereumAddress())],
    })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [live], resolveNativeToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: rowIdOf(request),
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
    expect(applyRequests.get(rowIdOf(request))).toMatchObject({ guardAddress: request.guard })
  })

  it('should, when a removal is still in signing, show it as a queued request on a row of its own that leaves no entry of the live ones', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live.safe, {
      status: 'configuration-in-signing',
      transaction: queuedTransaction(),
      configurations: [removalConfiguration(live.safe.address, faker.finance.ethereumAddress())],
    })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveNativeToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: rowIdOf(request),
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
    const guardConfigurations = buildAllowlistRemovalConfigurations({
      chainId: '11155111',
      safeAddress: live.safe.address,
      rules: [
        { tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] },
        { tokenAddress: ZERO_ADDRESS, recipients: [faker.finance.ethereumAddress()] },
      ],
    })
    const configurations = guardConfigurations.map((configuration) => ({ ...configuration, tokenMetadata: null }))
    const request = makeRequest(live.safe, { configurations })

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [live], resolveNativeToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: rowIdOf(request),
        data: { entries: [], baseline: live.data.entries },
        scheduledChange: expect.objectContaining({ operation: 'remove', root: request.root }),
      }),
    ])
    expect([...applyRequests.keys()]).toEqual([rowIdOf(request)])
    expect(applyRequests.get(rowIdOf(request))?.configurations).toEqual(guardConfigurations)
  })

  it('should, when the Safe has no live allowlist, add a first allowlist as a row of its own', () => {
    const safe = { chainId: '11155111', address: faker.finance.ethereumAddress() }
    const request = makeRequest(safe)

    const { policies, applyRequests } = mergeDelayedGuardRequests([request], [], resolveNativeToken)

    expect(policies).toEqual([
      expect.objectContaining({
        id: rowIdOf(request),
        status: 'active',
        scheduledChange: expect.objectContaining({ operation: 'create' }),
      }),
    ])
    expect(policies[0].data).not.toHaveProperty('changes')
    expect(applyRequests.get(policies[0].id)).toBeDefined()
  })

  it('should, when the applied removal waits for its guard removal, add a new request as a first allowlist on a row of its own', () => {
    const awaiting = mockAllowlistAwaitingGuardRemoval()
    const request = makeRequest(awaiting.safe)

    const { policies } = mergeDelayedGuardRequests([request], [awaiting], resolveNativeToken)

    expect(policies).toEqual([
      awaiting,
      expect.objectContaining({
        id: rowIdOf(request),
        scheduledChange: expect.objectContaining({ operation: 'create' }),
      }),
    ])
  })

  it('should, when an expired request and a new one in signing wait on the same guard, show each on a row of its own, the one in signing first', () => {
    const live = mockActiveAllowlist()
    const expired = makeRequest(live.safe, { status: 'expired', readyAt: 1_700_000_000, expiresAt: 1_700_604_800 })
    const requestedAgain = makeRequest(live.safe, {
      status: 'configuration-in-signing',
      readyAt: null,
      expiresAt: null,
      transaction: queuedTransaction(),
    })

    const { policies, applyRequests } = mergeDelayedGuardRequests([expired, requestedAgain], [live], resolveNativeToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({ id: rowIdOf(requestedAgain), status: 'pending', step: 'request' }),
      expect.objectContaining({
        id: rowIdOf(expired),
        status: 'active',
        scheduledChange: expect.objectContaining({ root: expired.root }),
      }),
    ])
    expect([...applyRequests.keys()]).toEqual([rowIdOf(requestedAgain), rowIdOf(expired)])
  })

  it('should, when a request targets another guard of the Safe, not change the live allowlist and show it as a first allowlist of that guard', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live.safe, { guard: faker.finance.ethereumAddress() })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveNativeToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: rowIdOf(request),
        enforcement: { via: 'guard', guardAddress: request.guard },
        scheduledChange: expect.objectContaining({ operation: 'create' }),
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
          tokenMetadata: null,
        },
        {
          target: usdc.token.address,
          selector: '0xa9059cbb',
          operation: 0,
          policy: '0x0000000000000000000000000000000000000000',
          data: '0x',
          tokenMetadata: null,
        },
      ],
    })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveNativeToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: rowIdOf(request),
        status: 'pending',
        operation: 'update',
        data: { entries: [usdt], baseline: live.data.entries },
      }),
    ])
  })

  it('should, when the Safe has a live allowlist, show a queued apply as a pending update on the row of its request', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live.safe, { status: 'application-in-signing', transaction: queuedTransaction() })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveNativeToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: rowIdOf(request),
        status: 'pending',
        operation: 'update',
        step: 'apply',
      }),
    ])
  })

  it('should, when no request is waiting, return the active rows as they are', () => {
    const live = mockActiveAllowlist()

    const { policies, applyRequests } = mergeDelayedGuardRequests([], [live], resolveNativeToken)

    expect(policies).toEqual([live])
    expect(applyRequests.size).toBe(0)
  })
})
