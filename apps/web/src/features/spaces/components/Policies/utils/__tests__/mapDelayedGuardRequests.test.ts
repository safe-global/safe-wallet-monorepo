import { faker } from '@faker-js/faker'
import { AbiCoder, getAddress } from 'ethers'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { PolicyConfigurationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { ConfigurationRequestDto } from '@/store/api/gateway/spacePolicies'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { getApplyAllowlistRequest, mapDelayedGuardRequest } from '../mapDelayedGuardRequests'
import {
  mockConfigurationRequest,
  mockExecutedTransaction,
  mockLinkedTransaction,
} from '../../mocks/configurationRequests'

const encodePolicyData = (entries: Array<[string, number]>): string =>
  AbiCoder.defaultAbiCoder().encode(['tuple(address recipient, uint8 permission)[]'], [entries])

const encodeErc20TransferPolicyData = (recipients: string[]): string =>
  encodePolicyData(recipients.map((recipient) => [recipient, 2]))

const resolveToken = (address: string): PolicyTokenInfo => ({ address, symbol: 'TKN', decimals: 18, logoUri: null })

const token = faker.finance.ethereumAddress()
const recipients = [faker.finance.ethereumAddress(), faker.finance.ethereumAddress()]
const nativeRecipient = faker.finance.ethereumAddress()

const makeRequest = (overrides: Partial<ConfigurationRequestDto> = {}): ConfigurationRequestDto =>
  mockConfigurationRequest({
    configurations: [
      {
        target: token,
        selector: '0xa9059cbb',
        operation: 0,
        policy: faker.finance.ethereumAddress(),
        data: encodeErc20TransferPolicyData(recipients),
      },
      {
        target: nativeRecipient,
        selector: '0x00000000',
        operation: 0,
        policy: faker.finance.ethereumAddress(),
        data: '0x',
      },
    ],
    ...overrides,
  })

const queuedRequest = (overrides: Partial<ConfigurationRequestDto> = {}): ConfigurationRequestDto =>
  makeRequest({
    status: 'queued',
    guard: null,
    requestedAt: null,
    readyAt: null,
    expiresAt: null,
    transactions: { request: mockLinkedTransaction(), apply: [], cancel: [], guardRemoval: [] },
    ...overrides,
  })

describe('mapDelayedGuardRequest removals', () => {
  it("should skip the unbound token and native rules, the guard's catch-all and the exit rules, when the request removes the allowlist", () => {
    const safe = { chainId: '11155111', address: faker.finance.ethereumAddress() }
    const policy = mapDelayedGuardRequest(
      makeRequest({
        safe,
        configurations: [
          {
            target: token,
            selector: '0xa9059cbb',
            operation: 0,
            policy: faker.finance.ethereumAddress(),
            data: encodeErc20TransferPolicyData(recipients),
          },
          { target: token, selector: '0xa9059cbb', operation: 0, policy: ZERO_ADDRESS, data: '0x' },
          { target: nativeRecipient, selector: '0x00000000', operation: 0, policy: ZERO_ADDRESS, data: '0x' },
          {
            target: ZERO_ADDRESS,
            selector: '0x00000000',
            operation: 0,
            policy: faker.finance.ethereumAddress(),
            data: '0x',
          },
          {
            target: safe.address,
            selector: '0xe19a9dd9',
            operation: 0,
            policy: faker.finance.ethereumAddress(),
            data: '0x',
          },
        ],
      }),
      { operation: 'remove', resolveToken },
    )

    expect(policy?.data.entries.map(({ token, recipients }) => [token.address, recipients.length])).toEqual([
      [token, 2],
    ])
  })

  it('should list no recipients for a token, when its rule data is not a recipient list', () => {
    const policy = mapDelayedGuardRequest(
      makeRequest({
        configurations: [
          {
            target: token,
            selector: '0xa9059cbb',
            operation: 0,
            policy: faker.finance.ethereumAddress(),
            data: '0x12',
          },
        ],
      }),
      { operation: 'create', resolveToken },
    )

    expect(policy?.data.entries).toEqual([{ token: resolveToken(token), recipients: [] }])
  })
})

describe('mapDelayedGuardRequest edits', () => {
  const [kept, revoked] = recipients
  const erc20Config = (entries: Array<[string, number]>): PolicyConfigurationDto => ({
    target: token,
    selector: '0xa9059cbb',
    operation: 0,
    policy: faker.finance.ethereumAddress(),
    data: encodePolicyData(entries),
  })
  const entriesOf = (configurations: ConfigurationRequestDto['configurations']) =>
    mapDelayedGuardRequest(makeRequest({ configurations }), { operation: 'update', resolveToken })?.data.entries

  it('should list no entry for a token that is only revoked', () => {
    expect(entriesOf([erc20Config([[revoked, 0]])])).toEqual([])
  })

  it('should list only the kept token, when another token is revoked and unbound', () => {
    const removed = faker.finance.ethereumAddress()
    const entries = entriesOf([
      erc20Config([[kept, 2]]),
      { ...erc20Config([[revoked, 0]]), target: removed },
      { ...erc20Config([]), target: removed, policy: ZERO_ADDRESS, data: '0x' },
    ])

    expect(entries?.map(({ token: { address } }) => address)).toEqual([token])
  })

  it('should list only the added recipient, when a config adds one and revokes another', () => {
    const [entry] = entriesOf([erc20Config([[kept, 2]]), erc20Config([[revoked, 0]])]) ?? []

    expect(entry.recipients).toEqual([{ account: getAddress(kept), permission: 'ALWAYS' }])
  })

  it('should list only the permitted recipient, when one config mixes permissions', () => {
    const [entry] =
      entriesOf([
        erc20Config([
          [kept, 2],
          [revoked, 0],
        ]),
      ]) ?? []

    expect(entry.recipients).toEqual([{ account: getAddress(kept), permission: 'ALWAYS' }])
  })

  it('should, when the request posts the transfer selector in upper case, list its recipients', () => {
    const [entry] = entriesOf([{ ...erc20Config([[kept, 2]]), selector: '0xA9059CBB' }]) ?? []

    expect(entry.recipients).toEqual([{ account: getAddress(kept), permission: 'ALWAYS' }])
  })

  it('should list no recipient for a native unbind', () => {
    const entries = entriesOf([
      { target: nativeRecipient, selector: '0x00000000', operation: 0, policy: ZERO_ADDRESS, data: '0x' },
    ])

    expect(entries).toEqual([])
  })
})

describe('mapDelayedGuardRequest', () => {
  it('maps a requested root to an allowlist waiting out or past its delay, with its apply window', () => {
    const policy = mapDelayedGuardRequest(makeRequest({ createdAt: 1_799_900_000, requestedAt: 1_799_913_600 }), {
      operation: 'create',
      resolveToken,
    })

    expect(policy).toMatchObject({
      status: 'active',
      scheduledChange: {
        operation: 'create',
        appliesAt: 1_800_000_000,
        expiresAt: 1_800_604_800,
        requestedAt: 1_799_913_600,
      },
    })
  })

  it('shows no request time when CGW has not indexed the request, even with a createdAt', () => {
    const policy = mapDelayedGuardRequest(makeRequest({ requestedAt: null }), { operation: 'create', resolveToken })

    expect(policy).toMatchObject({ status: 'active', scheduledChange: { requestedAt: undefined } })
  })

  it('decodes the stored configurations into one entry per token, native included', () => {
    const policy = mapDelayedGuardRequest(makeRequest(), { operation: 'create', resolveToken })

    expect(policy?.data.entries).toEqual([
      {
        token: resolveToken(token),
        recipients: recipients.map((account) => ({
          account: expect.stringMatching(new RegExp(account, 'i')),
          permission: 'ALWAYS',
        })),
      },
      { token: resolveToken(ZERO_ADDRESS), recipients: [{ account: nativeRecipient, permission: 'ALWAYS' }] },
    ])
  })

  it('keeps an expired request as a scheduled change, which the drawer reports as expired', () => {
    expect(
      mapDelayedGuardRequest(makeRequest({ status: 'expired' }), { operation: 'update', resolveToken }),
    ).toMatchObject({ status: 'active', scheduledChange: { operation: 'update' } })
  })

  it.each(['delay', 'ready'] as const)(
    'maps a %s request with an apply queued to a pending apply with its signatures, on the row of the request',
    (status) => {
      const apply = mockLinkedTransaction({ nonce: 7 })
      const request = makeRequest({
        status,
        transactions: { request: mockExecutedTransaction(), apply: [apply], cancel: [], guardRemoval: [] },
      })

      expect(mapDelayedGuardRequest(request, { operation: 'create', resolveToken })).toMatchObject({
        id: request.safeTxHash,
        status: 'pending',
        step: 'apply',
        operation: 'create',
        safeTxHash: apply.safeTxHash,
        nonce: 7,
        confirmationsSubmitted: 1,
        confirmationsRequired: 2,
      })
    },
  )

  it('maps a request whose apply executed but is not indexed yet to a processing apply', () => {
    const apply = mockExecutedTransaction()
    const request = makeRequest({
      status: 'ready',
      transactions: { request: mockExecutedTransaction(), apply: [apply], cancel: [], guardRemoval: [] },
    })

    expect(mapDelayedGuardRequest(request, { operation: 'update', resolveToken })).toMatchObject({
      id: request.safeTxHash,
      status: 'activating',
      step: 'apply',
      safeTxHash: apply.safeTxHash,
    })
  })

  it('maps a queued request to a pending change keyed on its safeTxHash, so the next owner can sign it from the panel', () => {
    const request = queuedRequest()

    expect(mapDelayedGuardRequest(request, { operation: 'update', resolveToken })).toMatchObject({
      id: request.safeTxHash,
      status: 'pending',
      step: 'request',
      operation: 'update',
      safeTxHash: request.safeTxHash,
      nonce: request.transactions.request.nonce,
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
      proposedAt: request.createdAt,
      expiresAt: undefined,
    })
  })

  it.each([
    ['delay', { status: 'active', scheduledChange: { operation: 'update' } }],
    ['ready', { status: 'active', scheduledChange: { operation: 'update' } }],
    ['expired', { status: 'active', scheduledChange: { operation: 'update' } }],
    ['applied', { status: 'active', scheduledChange: { closedAs: 'applied' } }],
    ['cancelled', { status: 'active', scheduledChange: { closedAs: 'cancelled' } }],
    ['processing', { status: 'activating', step: 'request' }],
    ['replaced', { status: 'failed', step: 'request', closedAs: 'replaced' }],
    ['rejected', { status: 'failed', step: 'request', closedAs: 'rejected' }],
  ] as const)('maps a %s request to its row', (status, expected) => {
    const request = makeRequest({ status })

    expect(mapDelayedGuardRequest(request, { operation: 'update', resolveToken })).toMatchObject({
      id: request.safeTxHash,
      ...expected,
    })
  })

  it('should, when the applied removal waits for the guard to come off, offer taking it off on the removal row', () => {
    const removal = makeRequest({ kind: 'removal', status: 'guard-removal' })

    expect(mapDelayedGuardRequest(removal, { operation: 'remove', resolveToken })).toMatchObject({
      id: removal.safeTxHash,
      status: 'active',
      enabled: true,
      awaitingGuardRemoval: true,
    })
  })

  it('should, when the guard removal is queued, show its transaction on the removal row', () => {
    const guardRemoval = mockLinkedTransaction({ confirmations: 1, confirmationsRequired: 2 })
    const removal = makeRequest({
      kind: 'removal',
      status: 'guard-removal-pending',
      transactions: { request: mockExecutedTransaction(), apply: [], cancel: [], guardRemoval: [guardRemoval] },
    })

    expect(mapDelayedGuardRequest(removal, { operation: 'remove', resolveToken })).toMatchObject({
      id: removal.safeTxHash,
      status: 'pending',
      operation: 'remove',
      step: 'remove-guard',
      safeTxHash: guardRemoval.safeTxHash,
      nonce: guardRemoval.nonce,
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
    })
  })

  it('should, when the queued guard removal executed before CGW says so, show it as processing', () => {
    const guardRemoval = mockExecutedTransaction()
    const removal = makeRequest({
      kind: 'removal',
      status: 'guard-removal-pending',
      transactions: { request: mockExecutedTransaction(), apply: [], cancel: [], guardRemoval: [guardRemoval] },
    })

    expect(mapDelayedGuardRequest(removal, { operation: 'remove', resolveToken })).toMatchObject({
      status: 'activating',
      step: 'remove-guard',
      safeTxHash: guardRemoval.safeTxHash,
    })
  })

  it('should, when the guard came off, keep the removal row as a record', () => {
    const removal = makeRequest({ kind: 'removal', status: 'removed' })

    const row = mapDelayedGuardRequest(removal, { operation: 'remove', resolveToken })

    expect(row).toMatchObject({
      id: removal.safeTxHash,
      status: 'active',
      scheduledChange: { operation: 'remove', closedAs: 'removed' },
    })
    expect(row).not.toHaveProperty('awaitingGuardRemoval')
  })

  it('maps a failed setup to its row', () => {
    const setup = makeRequest({ kind: 'setup', status: 'failed', readyAt: null, expiresAt: null })

    expect(mapDelayedGuardRequest(setup, { operation: 'create', resolveToken })).toMatchObject({
      id: setup.safeTxHash,
      status: 'failed',
      step: 'request',
    })
  })

  it("should, before a request executes on a guard, enforce it with the chain's guard", () => {
    const request = queuedRequest()

    expect(mapDelayedGuardRequest(request, { operation: 'create', resolveToken })).toMatchObject({
      enforcement: { via: 'guard', guardAddress: getPolicyGuardAddress(request.safe.chainId) },
    })
  })

  it('skips a queued request on a chain with no guard deployed', () => {
    const request = queuedRequest({ safe: { chainId: '999999999', address: faker.finance.ethereumAddress() } })

    expect(mapDelayedGuardRequest(request, { operation: 'create', resolveToken })).toBeUndefined()
  })

  it('should keep an applied setup, which waited out no delay, as a record of its creation dated when CGW stored it', () => {
    const request = makeRequest({ kind: 'setup', status: 'applied', readyAt: null, expiresAt: null, requestedAt: null })

    expect(mapDelayedGuardRequest(request, { operation: 'create', resolveToken })).toMatchObject({
      status: 'active',
      scheduledChange: { operation: 'create', appliesAt: request.createdAt, closedAs: 'applied' },
    })
  })

  it('should not list the Safe as a recipient of its own reject access, which a setup installs', () => {
    const request = makeRequest({ kind: 'setup', status: 'processing', readyAt: null })
    const rejectAccess = {
      target: request.safe.address,
      selector: '0x00000000',
      operation: 0 as const,
      policy: faker.finance.ethereumAddress(),
      data: '0x',
    }

    const row = mapDelayedGuardRequest(
      { ...request, configurations: [...request.configurations, rejectAccess] },
      { operation: 'create', resolveToken },
    )

    expect(row?.data.entries.flatMap((entry) => entry.recipients.map(({ account }) => account))).not.toContain(
      request.safe.address,
    )
  })
})

describe('getApplyAllowlistRequest', () => {
  it('returns the guard and the configurations to replay in applyConfiguration', () => {
    const request = makeRequest()

    expect(getApplyAllowlistRequest(request)).toEqual({
      chainId: request.safe.chainId,
      safeAddress: request.safe.address,
      guardAddress: request.guard,
      configurations: request.configurations,
    })
  })

  it('returns nothing before the request executes on a guard', () => {
    expect(getApplyAllowlistRequest(queuedRequest())).toBeUndefined()
  })
})
