import { AbiCoder } from 'ethers'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { OperationType } from '@safe-global/types-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import {
  ALLOWLIST_UNAVAILABLE_ERROR,
  EMPTY_ALLOWLIST_ERROR,
  INVALID_ADDRESS_ERROR,
  TOO_MANY_CONFIGURATIONS_ERROR,
  ZERO_ADDRESS_RECIPIENT_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { getPolicyEngineAddress } from '../policyEngineDeployments'
import { isRejectAccess } from '../rejectAccess'
import {
  MAX_POLICY_CONFIGURATIONS,
  buildAllowlistChangeConfigurations,
  buildAllowlistConfigurations,
  buildAllowlistRemovalConfigurations,
  clearGuardExitConfigurations,
  decodeErc20TransferPolicyData,
  encodeErc20TransferPolicyData,
} from '../allowlistConfigurations'

const CHAIN_ID = '11155111'
const TOKEN = '0x1111111111111111111111111111111111111111'
const TOKEN_2 = '0x2222222222222222222222222222222222222222'
const TOKEN_WITH_LETTERS = '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC'
const ALICE = '0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa'
const BOB = '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB'
const SAFE = '0x5afe5afE5afE5afE5afE5aFe5afe5Afe5afE5AFe'
const PERMISSION_NONE = 0

describe('allowlistConfigurations', () => {
  const erc20Policy = getPolicyEngineAddress(CHAIN_ID, 'ERC20TransferPolicy')
  const nativePolicy = getPolicyEngineAddress(CHAIN_ID, 'NativeTransferPolicy')

  it('maps an ERC-20 rule to one transfer configuration', () => {
    expect(buildAllowlistConfigurations(CHAIN_ID, [{ tokenAddress: TOKEN, recipients: [ALICE, BOB] }])).toEqual([
      {
        target: TOKEN,
        selector: '0xa9059cbb',
        operation: OperationType.Call,
        policy: erc20Policy,
        data: encodeErc20TransferPolicyData([ALICE, BOB]),
      },
    ])
  })

  it('maps a native rule to one configuration per recipient', () => {
    const configurations = buildAllowlistConfigurations(CHAIN_ID, [
      { tokenAddress: ZERO_ADDRESS, recipients: [ALICE, BOB] },
    ])

    expect(configurations).toEqual(
      [ALICE, BOB].map((target) => ({
        target,
        selector: '0x00000000',
        operation: OperationType.Call,
        policy: nativePolicy,
        data: '0x',
      })),
    )
  })

  it('keeps ERC-20 and native configurations in rule order', () => {
    const configurations = buildAllowlistConfigurations(CHAIN_ID, [
      { tokenAddress: ZERO_ADDRESS, recipients: [BOB] },
      { tokenAddress: TOKEN, recipients: [ALICE] },
      { tokenAddress: ZERO_ADDRESS, recipients: [ALICE] },
      { tokenAddress: TOKEN_2, recipients: [BOB] },
    ])

    expect(configurations.map((c) => c.target)).toEqual([BOB, TOKEN, ALICE, TOKEN_2])
  })

  it('throws when a native rule is on a chain without the native policy', () => {
    expect(() => buildAllowlistConfigurations('84532', [{ tokenAddress: ZERO_ADDRESS, recipients: [ALICE] }])).toThrow(
      ALLOWLIST_UNAVAILABLE_ERROR,
    )
  })

  it('throws when an ERC-20 rule is on a chain without the ERC-20 policy', () => {
    expect(() => buildAllowlistConfigurations('84532', [{ tokenAddress: TOKEN, recipients: [ALICE] }])).toThrow(
      ALLOWLIST_UNAVAILABLE_ERROR,
    )
  })

  it.each([TOKEN, ZERO_ADDRESS])('throws when a rule for %s lists the zero address as a recipient', (tokenAddress) => {
    expect(() => buildAllowlistConfigurations(CHAIN_ID, [{ tokenAddress, recipients: [ALICE, ZERO_ADDRESS] }])).toThrow(
      ZERO_ADDRESS_RECIPIENT_ERROR,
    )
  })

  it('throws when a recipient is the zero address without 0x', () => {
    const recipients = [ZERO_ADDRESS.slice(2)]

    expect(() => buildAllowlistConfigurations(CHAIN_ID, [{ tokenAddress: ZERO_ADDRESS, recipients }])).toThrow(
      ZERO_ADDRESS_RECIPIENT_ERROR,
    )
  })

  describe.each([
    ['has 42 hex characters', '0x22222222222222222222222222222222222222c200'],
    ['is empty', ''],
    ['is 0x0', '0x0'],
    ['is too short', '0x1234'],
    ['is not hex', 'not-an-address'],
    ['starts with a space', ` ${ALICE}`],
    ['ends with a space', `${ALICE} `],
    ['has a bad checksum', ALICE.replace('0xaA', '0xAa')],
  ])('when an address %s', (_, invalidAddress) => {
    it.each([
      ['token', { tokenAddress: invalidAddress, recipients: [fakerChecksummedAddress()] }],
      ['ERC-20 recipient', { tokenAddress: fakerChecksummedAddress(), recipients: [invalidAddress] }],
      ['ETH recipient', { tokenAddress: ZERO_ADDRESS, recipients: [invalidAddress] }],
    ])('throws the readable error for an invalid %s', (_, rule) => {
      expect(() => buildAllowlistConfigurations(CHAIN_ID, [rule])).toThrow(new Error(INVALID_ADDRESS_ERROR))
    })
  })

  it('builds the same configurations for lowercase addresses as for checksummed ones', () => {
    const rules = [
      { tokenAddress: TOKEN_WITH_LETTERS, recipients: [ALICE] },
      { tokenAddress: ZERO_ADDRESS, recipients: [BOB] },
    ]
    const lowercaseRules = rules.map(({ tokenAddress, recipients }) => ({
      tokenAddress: tokenAddress.toLowerCase(),
      recipients: recipients.map((recipient) => recipient.toLowerCase()),
    }))

    expect(buildAllowlistConfigurations(CHAIN_ID, lowercaseRules)).toEqual(
      buildAllowlistConfigurations(CHAIN_ID, rules),
    )
  })

  it('throws when there are no rules', () => {
    expect(() => buildAllowlistConfigurations(CHAIN_ID, [])).toThrow(EMPTY_ALLOWLIST_ERROR)
  })

  it.each([TOKEN, ZERO_ADDRESS])('throws when a rule for %s has no recipients', (tokenAddress) => {
    expect(() => buildAllowlistConfigurations(CHAIN_ID, [{ tokenAddress, recipients: [] }])).toThrow(
      EMPTY_ALLOWLIST_ERROR,
    )
  })

  it('allows exactly the maximum number of configurations', () => {
    const recipients = Array.from(
      { length: MAX_POLICY_CONFIGURATIONS },
      (_, i) => `0x${(i + 1).toString(16).padStart(40, '0')}`,
    )

    expect(buildAllowlistConfigurations(CHAIN_ID, [{ tokenAddress: ZERO_ADDRESS, recipients }])).toHaveLength(
      MAX_POLICY_CONFIGURATIONS,
    )
  })

  it('throws when there are more configurations than the maximum', () => {
    const recipients = Array.from(
      { length: MAX_POLICY_CONFIGURATIONS + 1 },
      (_, i) => `0x${(i + 1).toString(16).padStart(40, '0')}`,
    )

    expect(() => buildAllowlistConfigurations(CHAIN_ID, [{ tokenAddress: ZERO_ADDRESS, recipients }])).toThrow(
      TOO_MANY_CONFIGURATIONS_ERROR,
    )
  })

  it('encodes the recipients as ALWAYS-permission tuples', () => {
    const data = encodeErc20TransferPolicyData([ALICE, BOB])

    const [decoded] = AbiCoder.defaultAbiCoder().decode(['tuple(address recipient, uint8 permission)[]'], data)

    expect(decoded.map(([recipient, permission]: [string, bigint]) => [recipient, Number(permission)])).toEqual([
      [ALICE, 2],
      [BOB, 2],
    ])
  })

  it('decodes the recipients it encoded, in order', () => {
    expect(decodeErc20TransferPolicyData(encodeErc20TransferPolicyData([ALICE, BOB]))).toEqual({
      recipients: [
        { account: ALICE, permission: 'ALWAYS' },
        { account: BOB, permission: 'ALWAYS' },
      ],
      revoked: [],
    })
  })

  it('should, when a recipient has the one-time permission, decode it as ONCE', () => {
    expect(decodeErc20TransferPolicyData(encodeErc20TransferPolicyData([ALICE], 1))).toEqual({
      recipients: [{ account: ALICE, permission: 'ONCE' }],
      revoked: [],
    })
  })

  it('should, when a recipient has a permission the policy does not define, decode it as ALWAYS', () => {
    expect(decodeErc20TransferPolicyData(encodeErc20TransferPolicyData([ALICE], 3))).toEqual({
      recipients: [{ account: ALICE, permission: 'ALWAYS' }],
      revoked: [],
    })
  })

  it('should, when the data is not a recipient list, decode no recipients', () => {
    expect(decodeErc20TransferPolicyData('0xdeadbeef')).toEqual({ recipients: [], revoked: [] })
  })
})

describe('buildAllowlistRemovalConfigurations', () => {
  const erc20Policy = getPolicyEngineAddress(CHAIN_ID, 'ERC20TransferPolicy')
  const allowPolicy = getPolicyEngineAddress(CHAIN_ID, 'AllowPolicy')
  const guardExit = [
    { target: SAFE, selector: '0xe19a9dd9', operation: OperationType.Call, policy: allowPolicy, data: '0x' },
    { target: SAFE, selector: '0xe068df37', operation: OperationType.Call, policy: allowPolicy, data: '0x' },
    { target: SAFE, selector: '0xf08a0323', operation: OperationType.Call, policy: allowPolicy, data: '0x' },
  ]

  it('should revoke the recipients, then unbind the token rule, then allow the Safe setters, when a token is allowlisted', () => {
    expect(
      buildAllowlistRemovalConfigurations({
        chainId: CHAIN_ID,
        safeAddress: SAFE,
        rules: [{ tokenAddress: TOKEN, recipients: [ALICE, BOB] }],
      }),
    ).toEqual([
      {
        target: TOKEN,
        selector: '0xa9059cbb',
        operation: OperationType.Call,
        policy: erc20Policy,
        data: encodeErc20TransferPolicyData([ALICE, BOB], PERMISSION_NONE),
      },
      { target: TOKEN, selector: '0xa9059cbb', operation: OperationType.Call, policy: ZERO_ADDRESS, data: '0x' },
      ...guardExit,
    ])
  })

  it('should unbind one native rule per recipient, when ETH is allowlisted', () => {
    expect(
      buildAllowlistRemovalConfigurations({
        chainId: CHAIN_ID,
        safeAddress: SAFE,
        rules: [{ tokenAddress: ZERO_ADDRESS, recipients: [ALICE, BOB] }],
      }),
    ).toEqual([
      { target: ALICE, selector: '0x00000000', operation: OperationType.Call, policy: ZERO_ADDRESS, data: '0x' },
      { target: BOB, selector: '0x00000000', operation: OperationType.Call, policy: ZERO_ADDRESS, data: '0x' },
      ...guardExit,
    ])
  })

  it('should, when tokens and ETH are allowlisted, build the one root of the removal: each token revoked and unbound, each ETH recipient unbound, then the three Safe setters allowed', () => {
    expect(
      buildAllowlistRemovalConfigurations({
        chainId: CHAIN_ID,
        safeAddress: SAFE,
        rules: [
          { tokenAddress: TOKEN, recipients: [ALICE, BOB] },
          { tokenAddress: ZERO_ADDRESS, recipients: [ALICE] },
        ],
      }),
    ).toEqual([
      {
        target: TOKEN,
        selector: '0xa9059cbb',
        operation: OperationType.Call,
        policy: erc20Policy,
        data: encodeErc20TransferPolicyData([ALICE, BOB], PERMISSION_NONE),
      },
      { target: TOKEN, selector: '0xa9059cbb', operation: OperationType.Call, policy: ZERO_ADDRESS, data: '0x' },
      { target: ALICE, selector: '0x00000000', operation: OperationType.Call, policy: ZERO_ADDRESS, data: '0x' },
      ...guardExit,
    ])
  })

  it('should, when the allowlist is removed, leave the reject access bound', () => {
    const configurations = buildAllowlistRemovalConfigurations({
      chainId: CHAIN_ID,
      safeAddress: SAFE,
      rules: [{ tokenAddress: ZERO_ADDRESS, recipients: [ALICE] }],
    })

    expect(configurations.some((configuration) => isRejectAccess(configuration, SAFE))).toBe(false)
  })

  it('should throw that the allowlist is unavailable, when the chain has no policy deployments', () => {
    expect(() =>
      buildAllowlistRemovalConfigurations({
        chainId: '999999',
        safeAddress: SAFE,
        rules: [{ tokenAddress: TOKEN, recipients: [ALICE] }],
      }),
    ).toThrow(ALLOWLIST_UNAVAILABLE_ERROR)
  })
})

describe('clearGuardExitConfigurations', () => {
  it('should unbind both guard setters and the fallback handler setter, when a setup clears what a removal left', () => {
    expect(clearGuardExitConfigurations(SAFE)).toEqual([
      { target: SAFE, selector: '0xe19a9dd9', operation: OperationType.Call, policy: ZERO_ADDRESS, data: '0x' },
      { target: SAFE, selector: '0xe068df37', operation: OperationType.Call, policy: ZERO_ADDRESS, data: '0x' },
      { target: SAFE, selector: '0xf08a0323', operation: OperationType.Call, policy: ZERO_ADDRESS, data: '0x' },
    ])
  })
})

describe('buildAllowlistChangeConfigurations', () => {
  const CAROL = '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC'
  const USDC = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'
  const DAI = TOKEN_2
  const erc20Policy = getPolicyEngineAddress(CHAIN_ID, 'ERC20TransferPolicy')
  const nativePolicy = getPolicyEngineAddress(CHAIN_ID, 'NativeTransferPolicy')

  const rule = (tokenAddress: string, ...recipients: string[]) => ({ tokenAddress, recipients })
  const transfer = (token: string, recipients: string[], permission: number) => ({
    target: token,
    selector: '0xa9059cbb',
    operation: OperationType.Call,
    policy: erc20Policy,
    data: encodeErc20TransferPolicyData(recipients, permission),
  })
  const unbindConfig = (target: string, selector: string) => ({
    target,
    selector,
    operation: OperationType.Call,
    policy: ZERO_ADDRESS,
    data: '0x',
  })

  it('should return nothing, when the rules are unchanged', () => {
    const rules = [rule(USDC, ALICE, BOB), rule(ZERO_ADDRESS, ALICE)]

    expect(buildAllowlistChangeConfigurations(CHAIN_ID, rules, rules)).toEqual([])
  })

  it('should return nothing, when the same pairs differ only in case', () => {
    expect(
      buildAllowlistChangeConfigurations(
        CHAIN_ID,
        [rule(USDC.toLowerCase(), ALICE.toLowerCase(), BOB.toLowerCase()), rule(ZERO_ADDRESS, ALICE.toLowerCase())],
        [rule(USDC, ALICE, BOB), rule(ZERO_ADDRESS, ALICE)],
      ),
    ).toEqual([])
  })

  it('should allow only the added recipient, when one is added to a token', () => {
    expect(
      buildAllowlistChangeConfigurations(CHAIN_ID, [rule(USDC, ALICE, BOB)], [rule(USDC, ALICE, BOB, CAROL)]),
    ).toEqual([transfer(USDC, [CAROL], 2)])
  })

  it('should revoke only the removed recipient, when one is removed from a token', () => {
    expect(buildAllowlistChangeConfigurations(CHAIN_ID, [rule(USDC, ALICE, BOB)], [rule(USDC, ALICE)])).toEqual([
      transfer(USDC, [BOB], 0),
    ])
  })

  it('should, when one recipient is removed and the token differs only in case, revoke that recipient', () => {
    expect(
      buildAllowlistChangeConfigurations(CHAIN_ID, [rule(USDC.toLowerCase(), ALICE, BOB)], [rule(USDC, ALICE)]),
    ).toEqual([transfer(USDC, [BOB], 0)])
  })

  it('should, when one native recipient is removed and the recipients differ only in case, unbind that recipient', () => {
    expect(
      buildAllowlistChangeConfigurations(
        CHAIN_ID,
        [rule(ZERO_ADDRESS, ALICE.toLowerCase(), BOB.toLowerCase())],
        [rule(ZERO_ADDRESS, ALICE)],
      ),
    ).toEqual([unbindConfig(BOB, '0x00000000')])
  })

  it('should allow before it revokes, when a recipient is added and another removed', () => {
    expect(buildAllowlistChangeConfigurations(CHAIN_ID, [rule(USDC, ALICE, BOB)], [rule(USDC, ALICE, CAROL)])).toEqual([
      transfer(USDC, [CAROL], 2),
      transfer(USDC, [BOB], 0),
    ])
  })

  it('should revoke every recipient, then unbind the token, when a token is removed', () => {
    expect(buildAllowlistChangeConfigurations(CHAIN_ID, [rule(USDC, ALICE, BOB)], [rule(DAI, ALICE)])).toEqual([
      transfer(DAI, [ALICE], 2),
      transfer(USDC, [ALICE, BOB], 0),
      unbindConfig(USDC, '0xa9059cbb'),
    ])
  })

  it('should allow the recipients of an added token', () => {
    expect(
      buildAllowlistChangeConfigurations(CHAIN_ID, [rule(USDC, ALICE)], [rule(USDC, ALICE), rule(DAI, ALICE)]),
    ).toEqual([transfer(DAI, [ALICE], 2)])
  })

  it('should unbind a removed native recipient and bind an added one', () => {
    expect(
      buildAllowlistChangeConfigurations(CHAIN_ID, [rule(ZERO_ADDRESS, ALICE)], [rule(ZERO_ADDRESS, CAROL)]),
    ).toEqual([
      { target: CAROL, selector: '0x00000000', operation: OperationType.Call, policy: nativePolicy, data: '0x' },
      unbindConfig(ALICE, '0x00000000'),
    ])
  })

  it('should compare against each token own recipients, when the live sets differ', () => {
    expect(
      buildAllowlistChangeConfigurations(
        CHAIN_ID,
        [rule(USDC, ALICE, BOB), rule(DAI, ALICE)],
        [rule(USDC, ALICE, BOB), rule(DAI, ALICE, BOB)],
      ),
    ).toEqual([transfer(DAI, [BOB], 2)])
  })

  it('should emit checksummed addresses, when the baseline is lowercase', () => {
    const [configuration] = buildAllowlistChangeConfigurations(
      CHAIN_ID,
      [rule(USDC.toLowerCase(), ALICE.toLowerCase())],
      [rule(USDC, ALICE, BOB)],
    )

    expect(configuration.target).toBe(USDC)
    expect(decodeErc20TransferPolicyData(configuration.data).recipients).toEqual([
      { account: BOB, permission: 'ALWAYS' },
    ])
  })

  it('should revoke and unbind checksummed addresses, when what is removed is lowercase in the baseline', () => {
    const configurations = buildAllowlistChangeConfigurations(
      CHAIN_ID,
      [
        rule(USDC.toLowerCase(), ALICE.toLowerCase(), BOB.toLowerCase()),
        rule(DAI, ALICE),
        rule(ZERO_ADDRESS, ALICE.toLowerCase(), BOB.toLowerCase()),
      ],
      [rule(DAI, ALICE), rule(ZERO_ADDRESS, ALICE)],
    )

    expect(configurations).toEqual([
      transfer(USDC, [ALICE, BOB], 0),
      unbindConfig(USDC, '0xa9059cbb'),
      unbindConfig(BOB, '0x00000000'),
    ])
    expect(decodeErc20TransferPolicyData(configurations[0].data).revoked).toEqual([ALICE, BOB])
  })

  it('should throw, when a desired recipient is the zero address', () => {
    expect(() => buildAllowlistChangeConfigurations(CHAIN_ID, [rule(USDC, ALICE)], [rule(USDC, ZERO_ADDRESS)])).toThrow(
      ZERO_ADDRESS_RECIPIENT_ERROR,
    )
  })

  it('should throw, when the chain has no policy deployments', () => {
    expect(() => buildAllowlistChangeConfigurations('999999', [rule(USDC, ALICE)], [rule(USDC, ALICE, BOB)])).toThrow(
      ALLOWLIST_UNAVAILABLE_ERROR,
    )
  })

  it('should throw, when the change exceeds the configuration limit', () => {
    const recipients = Array.from(
      { length: MAX_POLICY_CONFIGURATIONS + 1 },
      (_, i) => `0x${(i + 1).toString(16).padStart(40, '0')}`,
    )

    expect(() => buildAllowlistChangeConfigurations(CHAIN_ID, [], [rule(ZERO_ADDRESS, ...recipients)])).toThrow(
      TOO_MANY_CONFIGURATIONS_ERROR,
    )
  })
})
