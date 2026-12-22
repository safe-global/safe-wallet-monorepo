import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type {
  PendingDelayedGuardPoliciesDto,
  PendingPolicyConfigurationDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  isActiveAllowlistPolicy,
  type AllowlistEntry,
  type AllowlistPolicyData,
  type Policy,
  type PolicySafe,
  type PolicyTokenInfo,
  type QueuedAllowlistPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { isAllowlistRemoval } from '@/features/policy-guard/public/services/guardExit'
import {
  decodeErc20TransferPolicyData,
  ERC20_TRANSFER_SELECTOR,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import type { ApplyAllowlistFlowData } from '../ApplyAllowlistFlow/types'
import { applyAllowlistRequest } from './applyAllowlistRequest'
import { entryFor } from './allowlistEntries'
import { isSameAllowlistGuard } from './mapAllowlists'
import { toPolicyToken } from './toPolicyToken'

type MapOptions = {
  /** `update` when the Safe already enforces an allowlist, so the request changes it; `remove` when it deletes it. */
  operation: 'create' | 'update' | 'remove'
  /** The coin of the request's chain, which names the native transfer entry. */
  nativeToken: PolicyTokenInfo
}

/**
 * One entry per token, the way the drawer lists them. Accesses other than token and native transfers are skipped,
 * as are the guard's catch-all rules and unbound token or native rules, which name no recipient.
 */
export const toAllowlistData = (
  configurations: readonly PendingPolicyConfigurationDto[],
  nativeToken: PolicyTokenInfo,
): AllowlistPolicyData => {
  const entries: AllowlistEntry[] = []

  for (const { target, selector, policy, data, tokenMetadata } of configurations) {
    if (selector.toLowerCase() === ERC20_TRANSFER_SELECTOR && !sameAddress(policy, ZERO_ADDRESS)) {
      const { recipients, revoked } = decodeErc20TransferPolicyData(data)
      if (recipients.length > 0 || revoked.length === 0) {
        entryFor(entries, toPolicyToken(target, tokenMetadata)).recipients.push(...recipients)
      }
    } else if (
      selector.toLowerCase() === NATIVE_TRANSFER_SELECTOR &&
      !sameAddress(target, ZERO_ADDRESS) &&
      !sameAddress(policy, ZERO_ADDRESS)
    ) {
      entryFor(entries, nativeToken).recipients.push({ account: target, permission: 'ALWAYS' })
    }
  }

  return { entries }
}

/** The row of one request: each root a guard holds for a Safe has its own. */
export const toAllowlistRequestId = ({ chainId, address }: PolicySafe, guardAddress: string, root: string): string =>
  `${chainId}:${address}:${guardAddress.toLowerCase()}:${root}`

/**
 * A delayed allowlist change as the drawer shows it: its `requestConfiguration` or `applyConfiguration` queued, or
 * requested and waiting for, past or out of its apply window. Drafts have no transaction to show.
 */
export const mapDelayedGuardRequest = (
  dto: PendingDelayedGuardPoliciesDto,
  { operation, nativeToken }: MapOptions,
): ActiveAllowlistPolicy | QueuedAllowlistPolicy | undefined => {
  if (!dto.guard || !dto.configurations) {
    return undefined
  }

  const base = {
    id: toAllowlistRequestId(dto.safe, dto.guard, dto.root),
    type: 'allowlist',
    safe: dto.safe,
    enforcement: { via: 'guard', guardAddress: dto.guard },
    enabled: true,
    data: toAllowlistData(dto.configurations, nativeToken),
    // The wallet's setup sets both guard slots, so the Safe's spending limits follow the allowlist too.
    spendingLimitsCovered: true,
  } as const

  switch (dto.status) {
    case 'pending-application':
    case 'expired':
      if (dto.readyAt === null) {
        return undefined
      }
      return {
        ...base,
        status: 'active',
        scheduledChange: {
          operation,
          appliesAt: dto.readyAt,
          expiresAt: dto.expiresAt ?? undefined,
          requestedAt: dto.requestedAt ?? undefined,
          root: dto.root,
        },
      }

    case 'configuration-in-signing':
    case 'application-in-signing':
    case 'application-ready':
      if (!dto.transaction) {
        return undefined
      }
      return {
        ...base,
        status: 'pending',
        operation,
        safeTxHash: dto.transaction.safeTxHash,
        nonce: dto.transaction.nonce,
        confirmationsSubmitted: dto.transaction.confirmations,
        confirmationsRequired: dto.transaction.confirmationsRequired,
        proposedAt: dto.transaction.proposedAt,
        expiresAt: dto.expiresAt ?? undefined,
        step: dto.status === 'configuration-in-signing' ? 'request' : 'apply',
        root: dto.root,
      }

    default:
      return undefined
  }
}

/** The fields the guard hashes, so what the owners sign never carries the token metadata CGW adds. */
const toPolicyConfiguration = ({
  target,
  selector,
  operation,
  policy,
  data,
}: PendingPolicyConfigurationDto): PolicyConfiguration => ({ target, selector, operation, policy, data })

/** What the apply flow needs to replay the request, once CGW knows its configurations. */
export const getApplyAllowlistRequest = (dto: PendingDelayedGuardPoliciesDto): ApplyAllowlistFlowData | undefined =>
  dto.guard && dto.configurations
    ? {
        chainId: dto.safe.chainId,
        safeAddress: dto.safe.address,
        guardAddress: dto.guard,
        configurations: dto.configurations.map(toPolicyConfiguration),
      }
    : undefined

export type MergedDelayedGuardRequests = {
  /** The active rows, each live allowlist followed by the rows of the requests to change it, then the other requests. */
  policies: Policy[]
  /** What the apply flow replays, keyed by the row id that offers it. */
  applyRequests: ReadonlyMap<string, ApplyAllowlistFlowData>
}

// The requests of one allowlist are listed closest to running on chain first.
const STATUS_RANK: Record<PendingDelayedGuardPoliciesDto['status'], number> = {
  'application-ready': 5,
  'application-in-signing': 4,
  'pending-application': 3,
  'configuration-in-signing': 2,
  expired: 1,
  draft: 0,
}

export const mergeDelayedGuardRequests = (
  dtos: readonly PendingDelayedGuardPoliciesDto[],
  active: readonly Policy[],
  resolveNativeToken: (chainId: string) => PolicyTokenInfo,
): MergedDelayedGuardRequests => {
  const requestRows = new Map<string, Policy[]>()
  const added: Policy[] = []
  const applyRequests = new Map<string, ApplyAllowlistFlowData>()

  for (const dto of [...dtos].sort((a, b) => STATUS_RANK[b.status] - STATUS_RANK[a.status])) {
    const { guard } = dto
    const allowlist = guard
      ? active.find(
          (policy): policy is ActiveAllowlistPolicy =>
            isActiveAllowlistPolicy(policy) &&
            isSameAllowlistGuard(policy, { safe: dto.safe, enforcement: { via: 'guard', guardAddress: guard } }),
        )
      : undefined
    // An applied removal left no rule in force to change.
    const live = allowlist?.awaitingGuardRemoval ? undefined : allowlist

    const isRemoval = !!dto.configurations && isAllowlistRemoval(dto.configurations, dto.safe.address)
    const nativeToken = resolveNativeToken(dto.safe.chainId)
    const row = mapDelayedGuardRequest(dto, {
      operation: isRemoval ? 'remove' : live ? 'update' : 'create',
      nativeToken,
    })
    if (!row) {
      continue
    }

    let data = row.data
    if (live && dto.configurations) {
      data = isRemoval
        ? { entries: [], baseline: live.data.entries }
        : applyAllowlistRequest(live.data, dto.configurations, nativeToken)
    }
    const shown: Policy =
      live && row.status === 'active'
        ? { ...live, id: row.id, data, scheduledChange: row.scheduledChange }
        : { ...row, data }
    if (live) {
      requestRows.set(live.id, [...(requestRows.get(live.id) ?? []), shown])
    } else {
      added.push(shown)
    }
    const request = getApplyAllowlistRequest(dto)
    if (request) {
      applyRequests.set(shown.id, request)
    }
  }

  return {
    policies: [...active.flatMap((policy) => [policy, ...(requestRows.get(policy.id) ?? [])]), ...added],
    applyRequests,
  }
}
