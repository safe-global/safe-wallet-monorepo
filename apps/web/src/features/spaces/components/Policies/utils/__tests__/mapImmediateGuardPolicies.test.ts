import { faker } from '@faker-js/faker'
import { AbiCoder } from 'ethers'
import type {
  Erc20TokenMetadataDto,
  PendingImmediateGuardPoliciesDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { mapImmediateGuardPolicies } from '../mapImmediateGuardPolicies'

const nativeToken: PolicyTokenInfo = { address: ZERO_ADDRESS, symbol: 'ETH', decimals: 18, logoUri: null }

const token = faker.finance.ethereumAddress()
const tokenMetadata: Erc20TokenMetadataDto = {
  type: 'ERC20',
  address: token,
  name: faker.finance.currencyName(),
  symbol: faker.finance.currencyCode(),
  decimals: faker.number.int({ min: 0, max: 18 }),
  logoUri: faker.image.url(),
  trusted: true,
}
const recipient = faker.finance.ethereumAddress()

const makeSetup = (overrides: Partial<PendingImmediateGuardPoliciesDto> = {}): PendingImmediateGuardPoliciesDto => ({
  kind: 'immediate-guard-policies',
  status: 'in-signing',
  safe: { chainId: '11155111', address: faker.finance.ethereumAddress() },
  guard: faker.finance.ethereumAddress(),
  configurations: [
    {
      target: token,
      selector: '0xa9059cbb',
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: AbiCoder.defaultAbiCoder().encode(['tuple(address recipient, uint8 permission)[]'], [[[recipient, 2]]]),
      tokenMetadata,
    },
  ],
  transaction: {
    safeTxHash: faker.string.hexadecimal({ length: 64 }),
    nonce: 4,
    confirmations: 1,
    confirmationsRequired: 2,
    proposedAt: 1_800_000_000,
    proposer: null,
  },
  ...overrides,
})

describe('mapImmediateGuardPolicies', () => {
  it('maps a queued guard setup to a pending allowlist creation with its signatures', () => {
    const setup = makeSetup()

    expect(mapImmediateGuardPolicies(setup, nativeToken)).toMatchObject({
      id: `${setup.safe.chainId}:${setup.safe.address}:${setup.transaction.safeTxHash}`,
      type: 'allowlist',
      status: 'pending',
      operation: 'create',
      appliesOnExecution: true,
      enforcement: { via: 'guard', guardAddress: setup.guard },
      safeTxHash: setup.transaction.safeTxHash,
      nonce: 4,
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
      proposedAt: 1_800_000_000,
    })
  })

  it('lists the recipients the setup binds per token, named by its metadata', () => {
    expect(mapImmediateGuardPolicies(makeSetup(), nativeToken)?.data.entries).toEqual([
      {
        token: {
          address: token,
          symbol: tokenMetadata.symbol,
          decimals: tokenMetadata.decimals,
          logoUri: tokenMetadata.logoUri,
        },
        recipients: [{ account: expect.stringMatching(new RegExp(recipient, 'i')), permission: 'ALWAYS' }],
      },
    ])
  })

  it('should, when the setup lets the signers reject, not list the Safe as an ETH recipient', () => {
    const setup = makeSetup()
    const rejectRule = {
      target: setup.safe.address,
      selector: '0x00000000',
      operation: 0 as const,
      policy: faker.finance.ethereumAddress(),
      data: '0x',
      tokenMetadata: null,
    }

    const mapped = mapImmediateGuardPolicies(
      { ...setup, configurations: [...setup.configurations, rejectRule] },
      nativeToken,
    )

    expect(mapped?.data.entries.map(({ token }) => token.address)).toEqual([token])
  })

  it('skips a setup that binds no transfer policy, which is not an allowlist', () => {
    const setup = makeSetup({
      configurations: [
        {
          target: faker.finance.ethereumAddress(),
          selector: '0x095ea7b3',
          operation: 0,
          policy: faker.finance.ethereumAddress(),
          data: '0x',
          tokenMetadata: null,
        },
      ],
    })

    expect(mapImmediateGuardPolicies(setup, nativeToken)).toBeUndefined()
  })
})
