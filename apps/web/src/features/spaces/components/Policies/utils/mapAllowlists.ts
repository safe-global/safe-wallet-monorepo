import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type {
  ActivePolicyDto,
  Erc20TransferPolicyDataDto,
  GuardSlotsDto,
  PolicyAccessDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  isSamePolicySafe,
  type AllowlistEntry,
  type AllowlistPolicy,
  type AllowlistRecipient,
  type PolicyEnforcement,
  type PolicySafe,
  type PolicyTokenInfo,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { isFallbackAccess } from '@/features/policy-guard/public/services/fallbackAccess'
import { isSetGuardAccess } from '@/features/policy-guard/public/services/guardExit'
import { toPolicyToken } from './toPolicyToken'

export type NativeTokenResolver = (chainId: string) => PolicyTokenInfo | undefined

const toChainAddressKey = (chainId: string, address: string): string => `${chainId}:${address.toLowerCase()}`

/** The row of the allowlist a guard enforces on a Safe: each guard of a Safe has its own. */
export const toAllowlistId = ({ chainId, address }: PolicySafe, guardAddress: string): string =>
  `allowlist:${toChainAddressKey(chainId, address)}:${guardAddress.toLowerCase()}`

/** The row of a change to the Safe's allowlist, beside the row of the rules in force; the guard removal ends it. */
export const toAllowlistChangeId = (safe: PolicySafe, guardAddress: string): string =>
  `${toAllowlistId(safe, guardAddress)}:change`

type AllowlistSlot = { safe: PolicySafe; enforcement: PolicyEnforcement }

/** Whether two rows are of the same Safe and guard: each guard of a Safe enforces its own allowlist. */
export const isSameAllowlistGuard = (a: AllowlistSlot, b: AllowlistSlot): boolean =>
  isSamePolicySafe(a.safe, b.safe) &&
  a.enforcement.via === 'guard' &&
  b.enforcement.via === 'guard' &&
  sameAddress(a.enforcement.guardAddress, b.enforcement.guardAddress)

type GuardEnforcement = Extract<ActivePolicyDto['enforcement'], { via: 'guard' }>

type Erc20AllowlistDto = ActivePolicyDto & {
  type: 'erc20-transfer'
  enforcement: GuardEnforcement
  data: Erc20TransferPolicyDataDto
}
type NativeAllowlistDto = ActivePolicyDto & { type: 'native-transfer'; enforcement: GuardEnforcement }
type AllowlistDto = Erc20AllowlistDto | NativeAllowlistDto

type AllowlistGroup = {
  safe: PolicySafe
  enabled: boolean
  spendingLimitsCovered: boolean
  guardAddress: string
  tokens: Map<string, AllowlistEntry>
  nativeRecipients: AllowlistRecipient[]
  awaitingGuardRemoval: boolean
}

const isAllowlistDto = (dto: ActivePolicyDto): dto is AllowlistDto =>
  dto.enforcement.via === 'guard' &&
  (dto.type === 'native-transfer' || (dto.type === 'erc20-transfer' && 'tokenAddress' in dto.data))

/** The rule an applied removal binds on `setGuard`; it matters only while the guard is on, waiting to be taken off. */
const isGuardExitDto = (dto: ActivePolicyDto): dto is ActivePolicyDto & { enforcement: GuardEnforcement } =>
  dto.type === 'allow' &&
  dto.enforcement.via === 'guard' &&
  !!dto.enforcement.guards.transactionGuard &&
  isSetGuardAccess(dto.enforcement.access, dto.safe.address)

/** CGW calls a policy enabled when either slot holds the guard, but owner transactions go through the transaction slot. */
const isEnforced = (guards: GuardSlotsDto): boolean => !!guards.transactionGuard

const toNativeRecipient = ({ target, selector, operation }: PolicyAccessDto): string | null => {
  if (operation !== 'CALL' || selector.toLowerCase() !== NATIVE_TRANSFER_SELECTOR) {
    return null
  }
  if (isFallbackAccess({ target, selector })) {
    return null
  }

  return target
}

const addRecipients = (current: AllowlistRecipient[], added: AllowlistRecipient[]): AllowlistRecipient[] => [
  ...current,
  ...added.filter((recipient) => !current.some(({ account }) => sameAddress(account, recipient.account))),
]

/** A token's `transfer` and `transferFrom` policies are one entry to a reader. */
const addToGroup = (group: AllowlistGroup, dto: AllowlistDto): void => {
  if (dto.type === 'native-transfer') {
    const recipient = toNativeRecipient(dto.enforcement.access)
    // The native policy has no permission, so a listed recipient is allowed outright.
    if (recipient) {
      group.nativeRecipients = addRecipients(group.nativeRecipients, [{ account: recipient, permission: 'ALWAYS' }])
    }
    return
  }

  const { tokenAddress, tokenMetadata, recipients } = dto.data
  const key = tokenAddress.toLowerCase()
  const entry = group.tokens.get(key) ?? { token: toPolicyToken(tokenAddress, tokenMetadata), recipients: [] }
  group.tokens.set(key, { ...entry, recipients: addRecipients(entry.recipients, recipients) })
}

const toAllowlist = (group: AllowlistGroup, resolveNativeToken: NativeTokenResolver): AllowlistPolicy[] => {
  const { chainId } = group.safe
  const nativeToken = group.nativeRecipients.length > 0 ? resolveNativeToken(chainId) : undefined
  const entries = [
    ...(nativeToken ? [{ token: nativeToken, recipients: group.nativeRecipients }] : []),
    ...group.tokens.values(),
  ]
  // A removal deleted every rule, but its row stays to offer taking the guard off.
  if (entries.length === 0 && !group.awaitingGuardRemoval) {
    return []
  }

  const { safe, guardAddress } = group
  return [
    {
      id: group.awaitingGuardRemoval ? toAllowlistChangeId(safe, guardAddress) : toAllowlistId(safe, guardAddress),
      type: 'allowlist',
      safe,
      enforcement: { via: 'guard', guardAddress },
      enabled: group.enabled,
      spendingLimitsCovered: group.spendingLimitsCovered,
      data: { entries },
      ...(group.awaitingGuardRemoval && { awaitingGuardRemoval: true }),
    },
  ]
}

/** The guard that enforces the policy; CGW names it in each slot that holds it. */
const guardOf = ({ guards }: GuardEnforcement, chainId: string): string =>
  (guards.transactionGuard ?? guards.moduleGuard)?.safePolicyGuard ?? getPolicyGuardAddress(chainId) ?? ''

/** CGW sends one policy per token and per ETH recipient; the table shows one allowlist per Safe and guard. */
export const toAllowlists = (dtos: ActivePolicyDto[], resolveNativeToken: NativeTokenResolver): AllowlistPolicy[] => {
  const byGuard = new Map<string, AllowlistGroup>()

  const groupFor = (dto: ActivePolicyDto & { enforcement: GuardEnforcement }): AllowlistGroup => {
    const guardAddress = guardOf(dto.enforcement, dto.safe.chainId)
    const key = toAllowlistId(dto.safe, guardAddress)
    const { guards } = dto.enforcement
    const group: AllowlistGroup = byGuard.get(key) ?? {
      safe: dto.safe,
      enabled: true,
      spendingLimitsCovered: true,
      guardAddress,
      tokens: new Map(),
      nativeRecipients: [],
      awaitingGuardRemoval: false,
    }

    group.enabled = group.enabled && isEnforced(guards)
    group.spendingLimitsCovered = group.spendingLimitsCovered && !!guards.moduleGuard
    byGuard.set(key, group)
    return group
  }

  for (const dto of dtos) {
    if (isGuardExitDto(dto)) {
      groupFor(dto).awaitingGuardRemoval = true
    } else if (isAllowlistDto(dto)) {
      addToGroup(groupFor(dto), dto)
    }
  }

  return [...byGuard.values()].flatMap((group) => toAllowlist(group, resolveNativeToken))
}
