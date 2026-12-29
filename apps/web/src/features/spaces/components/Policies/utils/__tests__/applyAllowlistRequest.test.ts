import { AbiCoder, getAddress } from 'ethers'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type {
  Erc20TokenMetadataDto,
  PendingPolicyConfigurationDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { AllowlistPolicyData, PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { applyAllowlistRequest } from '../applyAllowlistRequest'

const ERC20_TRANSFER_SELECTOR = '0xa9059cbb'
const NATIVE_TRANSFER_SELECTOR = '0x00000000'
const ERC20_POLICY = getAddress('0x' + 'e1'.repeat(20))
const NATIVE_POLICY = getAddress('0x' + 'e2'.repeat(20))

const address = (byte: string) => getAddress('0x' + byte.repeat(20))

const USDC = address('ac')
const DAI = address('da')
const WETH = address('bb')
const ALICE = address('a1')
const BOB = address('b0')
const CAROL = address('ca')

const token = (tokenAddress: string, symbol: string): PolicyTokenInfo => ({
  address: tokenAddress,
  symbol,
  decimals: 18,
  logoUri: `https://logo/${symbol}`,
})

const TOKENS: Record<string, PolicyTokenInfo> = {
  [USDC]: token(USDC, 'USDC'),
  [DAI]: token(DAI, 'DAI'),
  [WETH]: token(WETH, 'WETH'),
}
const ETH = token(ZERO_ADDRESS, 'ETH')

const metadataOf = (tokenAddress: string): Erc20TokenMetadataDto | null => {
  const known = TOKENS[getAddress(tokenAddress)]
  return known ? { ...known, logoUri: known.logoUri ?? '', type: 'ERC20', name: known.symbol, trusted: true } : null
}

const encode = (entries: Array<[string, number]>): string =>
  AbiCoder.defaultAbiCoder().encode(['tuple(address recipient, uint8 permission)[]'], [entries])

const allow = (target: string, recipients: string[]): PendingPolicyConfigurationDto => ({
  target,
  selector: ERC20_TRANSFER_SELECTOR,
  operation: 0,
  policy: ERC20_POLICY,
  data: encode(recipients.map((recipient) => [recipient, 2])),
  tokenMetadata: metadataOf(target),
})

const revoke = (target: string, recipients: string[]): PendingPolicyConfigurationDto => ({
  ...allow(target, []),
  data: encode(recipients.map((recipient) => [recipient, 0])),
})

const unbind = (target: string, selector: string): PendingPolicyConfigurationDto => ({
  target,
  selector,
  operation: 0,
  policy: ZERO_ADDRESS,
  data: '0x',
  tokenMetadata: null,
})

const allowNative = (recipient: string): PendingPolicyConfigurationDto => ({
  target: recipient,
  selector: NATIVE_TRANSFER_SELECTOR,
  operation: 0,
  policy: NATIVE_POLICY,
  data: '0x',
  tokenMetadata: null,
})

const always = (account: string) => ({ account, permission: 'ALWAYS' as const })

const LIVE: AllowlistPolicyData = {
  entries: [
    { token: TOKENS[USDC], recipients: [always(ALICE), always(BOB)] },
    { token: TOKENS[DAI], recipients: [always(ALICE)] },
  ],
}

describe('applyAllowlistRequest', () => {
  it('should, when the request allows a new recipient, add it to its token and keep the live entries as the baseline', () => {
    const result = applyAllowlistRequest(LIVE, [allow(USDC, [CAROL])], ETH)

    expect(result).toEqual({
      entries: [
        { token: TOKENS[USDC], recipients: [always(ALICE), always(BOB), always(CAROL)] },
        { token: TOKENS[DAI], recipients: [always(ALICE)] },
      ],
      baseline: LIVE.entries,
    })
  })

  it('should, when the request revokes a recipient, take it off its token', () => {
    const result = applyAllowlistRequest(LIVE, [revoke(USDC, [BOB])], ETH)

    expect(result.entries).toEqual([
      { token: TOKENS[USDC], recipients: [always(ALICE)] },
      { token: TOKENS[DAI], recipients: [always(ALICE)] },
    ])
  })

  it('should, when the request adds one recipient and revokes another, apply both', () => {
    const result = applyAllowlistRequest(LIVE, [allow(USDC, [CAROL]), revoke(USDC, [BOB])], ETH)

    expect(result.entries).toEqual([
      { token: TOKENS[USDC], recipients: [always(ALICE), always(CAROL)] },
      { token: TOKENS[DAI], recipients: [always(ALICE)] },
    ])
  })

  it('should, when the request unbinds a token, drop the token and keep it in the baseline', () => {
    const result = applyAllowlistRequest(LIVE, [revoke(USDC, [ALICE, BOB]), unbind(USDC, ERC20_TRANSFER_SELECTOR)], ETH)

    expect(result).toEqual({ entries: [{ token: TOKENS[DAI], recipients: [always(ALICE)] }], baseline: LIVE.entries })
  })

  it('should, when the request allows a token the live allowlist does not name, name it with the metadata of its configuration', () => {
    const result = applyAllowlistRequest(LIVE, [allow(WETH, [CAROL])], ETH)

    expect(result.entries).toEqual([...LIVE.entries, { token: TOKENS[WETH], recipients: [always(CAROL)] }])
  })

  it('should, when CGW could not resolve the metadata of a new token, show its shortened address and base units', () => {
    const unknown = address('0f')

    const result = applyAllowlistRequest(LIVE, [allow(unknown, [CAROL])], ETH)

    expect(result.entries[2].token).toEqual({
      address: unknown,
      symbol: shortenAddress(unknown),
      decimals: 0,
      logoUri: null,
    })
  })

  it("should keep a live token's name, when the request's config for it carries no metadata", () => {
    const result = applyAllowlistRequest(LIVE, [{ ...allow(USDC.toLowerCase(), [CAROL]), tokenMetadata: null }], ETH)

    expect(result.entries).toEqual([
      { token: TOKENS[USDC], recipients: [always(ALICE), always(BOB), always(CAROL)] },
      LIVE.entries[1],
    ])
  })

  it('should add a token the request unbound and allows again only once, named by the allowing config', () => {
    const result = applyAllowlistRequest(LIVE, [unbind(USDC, ERC20_TRANSFER_SELECTOR), allow(USDC, [CAROL])], ETH)

    expect(result.entries).toEqual([LIVE.entries[1], { token: TOKENS[USDC], recipients: [always(CAROL)] }])
  })

  it('should, when the request allows a native recipient, add the native token with it', () => {
    const result = applyAllowlistRequest(LIVE, [allowNative(CAROL)], ETH)

    expect(result.entries).toEqual([...LIVE.entries, { token: ETH, recipients: [always(CAROL)] }])
  })

  it('should remove a native recipient and the native token, when the request unbinds its last recipient', () => {
    const live: AllowlistPolicyData = {
      entries: [...LIVE.entries, { token: ETH, recipients: [always(CAROL)] }],
    }

    const result = applyAllowlistRequest(live, [unbind(CAROL, NATIVE_TRANSFER_SELECTOR)], ETH)

    expect(result).toEqual({ entries: LIVE.entries, baseline: live.entries })
  })

  it('should keep a native token, when the request unbinds one of its recipients', () => {
    const live: AllowlistPolicyData = {
      entries: [{ token: ETH, recipients: [always(ALICE), always(CAROL)] }],
    }

    const result = applyAllowlistRequest(live, [unbind(CAROL, NATIVE_TRANSFER_SELECTOR)], ETH)

    expect(result.entries).toEqual([{ token: ETH, recipients: [always(ALICE)] }])
  })

  it('should treat addresses that differ only in case as the same', () => {
    const result = applyAllowlistRequest(
      LIVE,
      [allow(USDC.toLowerCase(), [ALICE.toLowerCase()]), allow(DAI.toLowerCase(), [BOB.toLowerCase()])],
      ETH,
    )

    expect(result.entries).toEqual([
      { token: TOKENS[USDC], recipients: [always(ALICE), always(BOB)] },
      { token: TOKENS[DAI], recipients: [always(ALICE), always(BOB)] },
    ])
  })

  it('should, when the request posts the transfer selector in upper case, apply its rule', () => {
    const result = applyAllowlistRequest(LIVE, [{ ...allow(USDC, [CAROL]), selector: '0xA9059CBB' }], ETH)

    expect(result.entries[0].recipients).toContainEqual(always(CAROL))
  })

  it('should, when the request changes no pair, leave the entries as the baseline has them', () => {
    const result = applyAllowlistRequest(LIVE, [], ETH)

    expect(result).toEqual({ entries: LIVE.entries, baseline: LIVE.entries })
  })
})
