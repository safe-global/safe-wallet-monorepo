import { faker } from '@faker-js/faker'
import { AbiCoder, getAddress } from 'ethers'
import type { PolicyConfigurationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { mockActiveAllowlist } from '../../../../public/utils/allowlistPolicies'
import { mergeDelayedGuardRequests, type DelayedGuardRequestDto } from '../mapDelayedGuardRequests'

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
  overrides: Partial<DelayedGuardRequestDto> = {},
): DelayedGuardRequestDto => ({
  kind: 'delayed-guard-policies',
  status: 'pending-application',
  safeTxHash: faker.string.hexadecimal({ length: 64 }),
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
    expect(applyRequests.get(request.safeTxHash!)).toMatchObject({ guardAddress: request.guard })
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
    expect(applyRequests.get(request.safeTxHash!)).toMatchObject({ guardAddress: request.guard })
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
        id: request.safeTxHash,
        status: 'pending',
        operation: 'remove',
        step: 'request',
        root: request.root,
        data: { entries: [], baseline: live.data.entries },
      }),
    ])
  })

  it('should, when the Safe has no live allowlist, add a first allowlist as a row of its own', () => {
    const safe = { chainId: '11155111', address: faker.finance.ethereumAddress() }
    const request = makeRequest(safe)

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

  it('should, when an expired request and a new one in signing wait on the same Safe, list each on a row of its own', () => {
    const live = mockActiveAllowlist()
    const expired = makeRequest(live.safe, { status: 'expired', readyAt: 1_700_000_000, expiresAt: 1_700_604_800 })
    const requestedAgain = makeRequest(live.safe, {
      status: 'queued',
      readyAt: null,
      expiresAt: null,
      transaction: queuedTransaction(),
    })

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

  it('should, when CGW serves no safeTxHash for a request in signing, key its row on its transaction', () => {
    const live = mockActiveAllowlist()
    const transaction = queuedTransaction()
    const request = makeRequest(live.safe, { status: 'configuration-in-signing', safeTxHash: null, transaction })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies[1]).toMatchObject({ id: transaction.safeTxHash, status: 'pending' })
  })

  it('should, when CGW serves no safeTxHash for an executed request, key its row on the Safe and the root', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live.safe, { safeTxHash: undefined })

    const { policies } = mergeDelayedGuardRequests([request], [live], resolveToken)

    expect(policies[1]).toMatchObject({ id: `${live.safe.chainId}:${live.safe.address}:${request.root}` })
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
        id: request.safeTxHash,
        status: 'pending',
        operation: 'update',
        data: { entries: [usdt], baseline: live.data.entries },
      }),
    ])
  })

  it('should, when the Safe has a live allowlist, show a queued apply as a pending update on the row of its request', () => {
    const live = mockActiveAllowlist()
    const request = makeRequest(live.safe, { status: 'application-in-signing', transaction: queuedTransaction() })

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

  it('should, once a setup is applied, show it as the record of the creation of the rules in force, after them', () => {
    const live = mockActiveAllowlist()
    const setup = makeRequest(live.safe, {
      status: 'applied',
      readyAt: null,
      expiresAt: null,
      createdAt: 1_799_900_000,
    })

    const { policies } = mergeDelayedGuardRequests([setup], [live], resolveToken)

    expect(policies).toEqual([
      live,
      expect.objectContaining({
        id: setup.safeTxHash,
        status: 'active',
        scheduledChange: expect.objectContaining({ operation: 'create', closedAs: 'applied' }),
      }),
    ])
    expect(policies[1].data).not.toHaveProperty('changes')
  })

  it('should, when no request is waiting, return the active rows as they are', () => {
    const live = mockActiveAllowlist()

    const { policies, applyRequests } = mergeDelayedGuardRequests([], [live], resolveToken)

    expect(policies).toEqual([live])
    expect(applyRequests.size).toBe(0)
  })
})
