import { faker } from '@faker-js/faker'
import { AbiCoder, getAddress } from 'ethers'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type {
  PendingDelayedGuardPoliciesDto,
  PendingPolicyConfigurationDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import {
  createApplyConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { erc20TokenMetadataBuilder } from '@/tests/builders/tokens'
import { getApplyAllowlistRequest, mapDelayedGuardRequest } from '../mapDelayedGuardRequests'

const encodePolicyData = (entries: Array<[string, number]>): string =>
  AbiCoder.defaultAbiCoder().encode(['tuple(address recipient, uint8 permission)[]'], [entries])

const encodeErc20TransferPolicyData = (recipients: string[]): string =>
  encodePolicyData(recipients.map((recipient) => [recipient, 2]))

const nativeToken: PolicyTokenInfo = { address: ZERO_ADDRESS, symbol: 'ETH', decimals: 18, logoUri: null }

const token = faker.finance.ethereumAddress()
const tokenMetadata = erc20TokenMetadataBuilder().with({ address: token }).build()
const tokenInfo: PolicyTokenInfo = {
  address: token,
  symbol: tokenMetadata.symbol,
  decimals: tokenMetadata.decimals,
  logoUri: tokenMetadata.logoUri,
}
const recipients = [faker.finance.ethereumAddress(), faker.finance.ethereumAddress()]
const nativeRecipient = faker.finance.ethereumAddress()

const makeRequest = (overrides: Partial<PendingDelayedGuardPoliciesDto> = {}): PendingDelayedGuardPoliciesDto => ({
  kind: 'delayed-guard-policies',
  status: 'pending-application',
  safe: { chainId: '11155111', address: faker.finance.ethereumAddress() },
  guard: faker.finance.ethereumAddress(),
  root: faker.string.hexadecimal({ length: 64 }),
  configurations: [
    {
      target: token,
      selector: '0xa9059cbb',
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: encodeErc20TransferPolicyData(recipients),
      tokenMetadata,
    },
    {
      target: nativeRecipient,
      selector: '0x00000000',
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: '0x',
      tokenMetadata: null,
    },
  ],
  readyAt: 1_800_000_000,
  expiresAt: 1_800_604_800,
  transaction: null,
  createdAt: 1_799_900_000,
  requestedAt: 1_799_913_600,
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
            tokenMetadata,
          },
          {
            target: token,
            selector: '0xa9059cbb',
            operation: 0,
            policy: ZERO_ADDRESS,
            data: '0x',
            tokenMetadata: null,
          },
          {
            target: nativeRecipient,
            selector: '0x00000000',
            operation: 0,
            policy: ZERO_ADDRESS,
            data: '0x',
            tokenMetadata: null,
          },
          {
            target: ZERO_ADDRESS,
            selector: '0x00000000',
            operation: 0,
            policy: faker.finance.ethereumAddress(),
            data: '0x',
            tokenMetadata: null,
          },
          {
            target: safe.address,
            selector: '0xe19a9dd9',
            operation: 0,
            policy: faker.finance.ethereumAddress(),
            data: '0x',
            tokenMetadata: null,
          },
        ],
      }),
      { operation: 'remove', nativeToken },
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
            tokenMetadata,
          },
        ],
      }),
      { operation: 'create', nativeToken },
    )

    expect(policy?.data.entries).toEqual([{ token: tokenInfo, recipients: [] }])
  })
})

describe('mapDelayedGuardRequest recipients', () => {
  it('should not list the Safe as a recipient of its own reject access', () => {
    const request = makeRequest()
    const rejectAccess: PendingPolicyConfigurationDto = {
      target: request.safe.address,
      selector: '0x00000000',
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: '0x',
      tokenMetadata: null,
    }

    const row = mapDelayedGuardRequest(
      { ...request, configurations: [...(request.configurations ?? []), rejectAccess] },
      { operation: 'create', nativeToken },
    )

    const listed = row?.data.entries.flatMap((entry) => entry.recipients.map(({ account }) => account))
    expect(listed).toContain(nativeRecipient)
    expect(listed).not.toContain(request.safe.address)
  })
})

describe('mapDelayedGuardRequest edits', () => {
  const [kept, revoked] = recipients
  const erc20Config = (entries: Array<[string, number]>): PendingPolicyConfigurationDto => ({
    target: token,
    selector: '0xa9059cbb',
    operation: 0,
    policy: faker.finance.ethereumAddress(),
    data: encodePolicyData(entries),
    tokenMetadata,
  })
  const entriesOf = (configurations: PendingDelayedGuardPoliciesDto['configurations']) =>
    mapDelayedGuardRequest(makeRequest({ configurations }), { operation: 'update', nativeToken })?.data.entries

  it('should list one entry per token, named by its first config, when two configs name it in different case', () => {
    const entries = entriesOf([
      erc20Config([[kept, 2]]),
      { ...erc20Config([[revoked, 2]]), target: getAddress(token), tokenMetadata: null },
    ])

    expect(entries).toEqual([
      {
        token: tokenInfo,
        recipients: [kept, revoked].map((account) => ({ account: getAddress(account), permission: 'ALWAYS' })),
      },
    ])
  })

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
      {
        target: nativeRecipient,
        selector: '0x00000000',
        operation: 0,
        policy: ZERO_ADDRESS,
        data: '0x',
        tokenMetadata: null,
      },
    ])

    expect(entries).toEqual([])
  })
})

describe('mapDelayedGuardRequest', () => {
  it('maps a requested root to an allowlist waiting out or past its delay, with its apply window', () => {
    const policy = mapDelayedGuardRequest(makeRequest({ createdAt: 1_799_900_000, requestedAt: 1_799_913_600 }), {
      operation: 'create',
      nativeToken,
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

  it('shows no request time when requestedAt is null, even with a createdAt', () => {
    const policy = mapDelayedGuardRequest(makeRequest({ createdAt: 1_799_900_000, requestedAt: null }), {
      operation: 'create',
      nativeToken,
    })

    expect(policy).toMatchObject({ status: 'active', scheduledChange: { requestedAt: undefined } })
  })

  it('should, when CGW could not resolve the metadata of a token, show its shortened address and base units', () => {
    const [configuration] = makeRequest().configurations ?? []

    const policy = mapDelayedGuardRequest(
      makeRequest({ configurations: [{ ...configuration, tokenMetadata: null }] }),
      {
        operation: 'create',
        nativeToken,
      },
    )

    expect(policy?.data.entries[0].token).toEqual({
      address: token,
      symbol: shortenAddress(token),
      decimals: 0,
      logoUri: null,
    })
  })

  it('decodes the stored configurations into one entry per token named by its metadata, native included', () => {
    const policy = mapDelayedGuardRequest(makeRequest(), { operation: 'create', nativeToken })

    expect(policy?.data.entries).toEqual([
      {
        token: tokenInfo,
        recipients: recipients.map((account) => ({
          account: expect.stringMatching(new RegExp(account, 'i')),
          permission: 'ALWAYS',
        })),
      },
      { token: nativeToken, recipients: [{ account: nativeRecipient, permission: 'ALWAYS' }] },
    ])
  })

  it('keeps an expired request as a scheduled change, which the drawer reports as expired', () => {
    expect(
      mapDelayedGuardRequest(makeRequest({ status: 'expired' }), { operation: 'update', nativeToken }),
    ).toMatchObject({ status: 'active', scheduledChange: { operation: 'update' } })
  })

  it('maps a queued apply to a pending allowlist with its signatures, reusing the pending panel', () => {
    const transaction = {
      safeTxHash: faker.string.hexadecimal({ length: 64 }),
      nonce: 7,
      confirmations: 1,
      confirmationsRequired: 2,
      proposedAt: 1_800_100_000,
      proposer: null,
    }

    expect(
      mapDelayedGuardRequest(makeRequest({ status: 'application-in-signing', transaction }), {
        operation: 'create',
        nativeToken,
      }),
    ).toMatchObject({
      status: 'pending',
      operation: 'create',
      safeTxHash: transaction.safeTxHash,
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
    })
  })

  it('maps a queued request to a pending change, so the next owner can sign it from the panel', () => {
    const transaction = {
      safeTxHash: faker.string.hexadecimal({ length: 64 }),
      nonce: 3,
      confirmations: 1,
      confirmationsRequired: 2,
      proposedAt: 1_800_100_000,
      proposer: null,
    }

    expect(
      mapDelayedGuardRequest(
        makeRequest({ status: 'configuration-in-signing', readyAt: null, expiresAt: null, transaction }),
        { operation: 'update', nativeToken },
      ),
    ).toMatchObject({
      status: 'pending',
      operation: 'update',
      safeTxHash: transaction.safeTxHash,
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
      expiresAt: undefined,
    })
  })

  it('skips a draft, which has no transaction to sign', () => {
    expect(
      mapDelayedGuardRequest(makeRequest({ status: 'draft' }), { operation: 'create', nativeToken }),
    ).toBeUndefined()
  })

  it('skips a root requested outside the wallet, whose configurations CGW does not know', () => {
    expect(
      mapDelayedGuardRequest(makeRequest({ configurations: null }), { operation: 'create', nativeToken }),
    ).toBeUndefined()
  })
})

describe('getApplyAllowlistRequest', () => {
  const toGuardFields = ({ target, selector, operation, policy, data }: PendingPolicyConfigurationDto) => ({
    target,
    selector,
    operation,
    policy,
    data,
  })

  it('returns the guard and the configurations to replay in applyConfiguration, without their token metadata', () => {
    const request = makeRequest()

    expect(getApplyAllowlistRequest(request)).toEqual({
      chainId: request.safe.chainId,
      safeAddress: request.safe.address,
      guardAddress: request.guard,
      configurations: request.configurations?.map(toGuardFields),
    })
  })

  it('keeps the calldata and root of the configurations as CGW lists them', () => {
    const request = makeRequest()
    const guard = faker.finance.ethereumAddress()
    const listed = request.configurations ?? []

    const { configurations } = getApplyAllowlistRequest(request) ?? { configurations: [] }

    expect(createApplyConfigurationTx(guard, configurations)).toEqual(createApplyConfigurationTx(guard, listed))
    expect(getConfigurationRoot(configurations)).toBe(getConfigurationRoot(listed))
  })

  it('returns nothing without the configurations', () => {
    expect(getApplyAllowlistRequest(makeRequest({ configurations: null }))).toBeUndefined()
  })
})
