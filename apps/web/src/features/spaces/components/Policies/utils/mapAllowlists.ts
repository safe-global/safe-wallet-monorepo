import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type {
  ActivePolicyDto,
  Erc20TransferPolicyDataDto,
  GuardSlotsDto,
  PolicyAccessDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type {
  AllowlistEntry,
  AllowlistPolicy,
  AllowlistRecipient,
  PolicySafe,
  PolicyTokenInfo,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { isFallbackAccess } from '@/features/policy-guard/public/services/fallbackAccess'
import { isSetGuardAccess } from '@/features/policy-guard/public/services/guardExit'
import { getMissingGuardSlot } from '@/features/policy-guard/public/services/missingGuardSlot'
import { toPolicyToken } from './toPolicyToken'

export type NativeTokenResolver = (chainId: string) => PolicyTokenInfo | undefined

const toChainAddressKey = (chainId: string, address: string): string => `${chainId}:${address.toLowerCase()}`

/** The row of the allowlist in force on a Safe. */
export const toAllowlistId = ({ chainId, address }: PolicySafe): string =>
  `allowlist:${toChainAddressKey(chainId, address)}`

/** The row of a change to the Safe's allowlist, beside the row of the rules in force; the guard removal ends it. */
export const toAllowlistChangeId = (safe: PolicySafe): string => `${toAllowlistId(safe)}:change`

// Drop once CGW's `updatedAt` is in the generated types.
type DatedPolicyDto = ActivePolicyDto & { updatedAt?: number | null }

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
  missingGuardSlot?: AllowlistPolicy['missingGuardSlot']
  guardAddress?: string
  tokens: Map<string, AllowlistEntry>
  nativeRecipients: AllowlistRecipient[]
  awaitingGuardRemoval: boolean
  updatedAt?: number
}

const isAllowlistDto = (dto: ActivePolicyDto): dto is AllowlistDto =>
  dto.enforcement.via === 'guard' &&
  (dto.type === 'native-transfer' || (dto.type === 'erc20-transfer' && 'tokenAddress' in dto.data))

/** The rule an applied removal binds on `setGuard`; it matters only while the guard is on, waiting to be taken off. */
const isGuardExitDto = (dto: ActivePolicyDto): dto is ActivePolicyDto & { enforcement: GuardEnforcement } =>
  dto.type === 'allow' &&
  dto.enforcement.via === 'guard' &&
  !!(dto.enforcement.guards.transactionGuard ?? dto.enforcement.guards.moduleGuard) &&
  isSetGuardAccess(dto.enforcement.access, dto.safe.address)

// CGW calls a policy enabled with the guard in either slot, but the rules hold only when one guard is in both
const isEnforced = ({ transactionGuard, moduleGuard }: GuardSlotsDto): boolean =>
  !!transactionGuard && !!moduleGuard && sameAddress(transactionGuard.safePolicyGuard, moduleGuard.safePolicyGuard)

/** Module transactions, such as spending limits, reach the allowlist's guard only when the module slot holds it. */
const coversModuleTransactions = ({ transactionGuard, moduleGuard }: GuardSlotsDto): boolean =>
  !!moduleGuard && (!transactionGuard || sameAddress(transactionGuard.safePolicyGuard, moduleGuard.safePolicyGuard))

const toMissingGuardSlot = ({ transactionGuard, moduleGuard }: GuardSlotsDto): AllowlistGroup['missingGuardSlot'] =>
  getMissingGuardSlot({ transaction: transactionGuard?.safePolicyGuard, module: moduleGuard?.safePolicyGuard })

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

/** The policies of one Safe can sit on two guards, each with its own date. */
const latestDate = (current: number | undefined, date: number | null | undefined): number | undefined =>
  Math.max(current ?? 0, date ?? 0) || undefined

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

  return [
    {
      id: group.awaitingGuardRemoval ? toAllowlistChangeId(group.safe) : toAllowlistId(group.safe),
      type: 'allowlist',
      safe: group.safe,
      enforcement: {
        via: 'guard',
        guardAddress: group.guardAddress ?? getPolicyGuardAddress(group.safe.chainId) ?? '',
      },
      enabled: group.enabled,
      spendingLimitsCovered: group.spendingLimitsCovered,
      ...(group.missingGuardSlot && { missingGuardSlot: group.missingGuardSlot }),
      data: { entries },
      ...(group.awaitingGuardRemoval && { awaitingGuardRemoval: true }),
      updatedAt: group.updatedAt,
    },
  ]
}

/** CGW sends one policy per token and per ETH recipient; the table shows one allowlist per Safe. */
export const toAllowlists = (dtos: DatedPolicyDto[], resolveNativeToken: NativeTokenResolver): AllowlistPolicy[] => {
  const bySafe = new Map<string, AllowlistGroup>()

  const groupFor = (dto: DatedPolicyDto & { enforcement: GuardEnforcement }): AllowlistGroup => {
    const key = toChainAddressKey(dto.safe.chainId, dto.safe.address)
    const { guards } = dto.enforcement
    const group: AllowlistGroup = bySafe.get(key) ?? {
      safe: dto.safe,
      enabled: true,
      spendingLimitsCovered: true,
      tokens: new Map(),
      nativeRecipients: [],
      awaitingGuardRemoval: false,
    }

    group.enabled = group.enabled && isEnforced(guards)
    group.spendingLimitsCovered = group.spendingLimitsCovered && coversModuleTransactions(guards)
    group.updatedAt = latestDate(group.updatedAt, dto.updatedAt)
    group.missingGuardSlot ??= toMissingGuardSlot(guards)
    group.guardAddress ??= (guards.transactionGuard ?? guards.moduleGuard)?.safePolicyGuard
    bySafe.set(key, group)
    return group
  }

  for (const dto of dtos) {
    if (isGuardExitDto(dto)) {
      groupFor(dto).awaitingGuardRemoval = true
    } else if (isAllowlistDto(dto)) {
      addToGroup(groupFor(dto), dto)
    }
  }

  return [...bySafe.values()].flatMap((group) => toAllowlist(group, resolveNativeToken))
}
