import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type {
  PendingDelayedGuardPoliciesDto,
  PolicyConfigurationDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  isActiveAllowlistPolicy,
  isSamePolicySafe,
  type AllowlistEntry,
  type AllowlistPolicyData,
  type AllowlistQueuedClosure,
  type AllowlistScheduledChange,
  type AllowlistTransactionStep,
  type PendingAllowlistPolicy,
  type Policy,
  type PolicyTokenInfo,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { isAllowlistRemoval } from '@/features/policy-guard/public/services/guardExit'
import { isRejectAccess } from '@/features/policy-guard/public/services/rejectAccess'
import {
  decodeErc20TransferPolicyData,
  ERC20_TRANSFER_SELECTOR,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import type { ApplyAllowlistFlowData } from '../ApplyAllowlistFlow/types'
import { applyAllowlistRequest } from './applyAllowlistRequest'

/** The row statuses CGW serves per request (WA-4584). */
export type AllowlistRequestStatus =
  'queued' | 'processing' | 'delay' | 'ready' | 'applied' | 'cancelled' | 'expired' | 'failed' | 'replaced' | 'rejected'

// Drop the extra fields once CGW's per-request rows are in the generated types.
export type DelayedGuardRequestDto = Omit<PendingDelayedGuardPoliciesDto, 'status'> & {
  status: PendingDelayedGuardPoliciesDto['status'] | AllowlistRequestStatus
  /** Unix seconds requestConfiguration executed on chain; null until it does. */
  requestedAt?: number | null
  /** The request's own transaction, `requestConfiguration`, which identifies its row. */
  safeTxHash?: string | null
}

type MapOptions = {
  /** `update` when the Safe already enforces an allowlist, so the request changes it; `remove` when it deletes it. */
  operation: 'create' | 'update' | 'remove'
  resolveToken: (address: string) => PolicyTokenInfo
}

/**
 * One entry per token, the way the drawer lists them. Accesses other than token and native transfers are skipped,
 * as are the guard's catch-all rules, unbound token or native rules, which name no recipient, and the Safe's
 * reject access, which shares the native transfer's empty selector.
 */
export const toAllowlistData = (
  configurations: readonly PolicyConfigurationDto[],
  safeAddress: string,
  resolveToken: MapOptions['resolveToken'],
): AllowlistPolicyData => {
  const entries: AllowlistEntry[] = []
  const entryFor = (tokenAddress: string): AllowlistEntry => {
    const existing = entries.find(({ token }) => sameAddress(token.address, tokenAddress))
    if (existing) return existing
    const entry = { token: resolveToken(tokenAddress), recipients: [] }
    entries.push(entry)
    return entry
  }

  for (const configuration of configurations) {
    const { target, selector, policy, data } = configuration
    if (isRejectAccess(configuration, safeAddress)) continue
    if (selector.toLowerCase() === ERC20_TRANSFER_SELECTOR && !sameAddress(policy, ZERO_ADDRESS)) {
      const { recipients, revoked } = decodeErc20TransferPolicyData(data)
      if (recipients.length > 0 || revoked.length === 0) entryFor(target).recipients.push(...recipients)
    } else if (
      selector.toLowerCase() === NATIVE_TRANSFER_SELECTOR &&
      !sameAddress(target, ZERO_ADDRESS) &&
      !sameAddress(policy, ZERO_ADDRESS)
    ) {
      entryFor(ZERO_ADDRESS).recipients.push({ account: target, permission: 'ALWAYS' })
    }
  }

  return { entries }
}

/** A setup configures its root at once, so it has no apply window and CGW reports it applied once indexed. */
const isAppliedSetup = (dto: DelayedGuardRequestDto): boolean => dto.status === 'applied' && dto.readyAt === null

/** A request's row is keyed on its own transaction; one CGW knows only by its root falls back to that. */
export const toRequestRowId = (dto: DelayedGuardRequestDto): string => {
  const isOwnTx = dto.status === 'configuration-in-signing' || dto.status === 'queued'
  const safeTxHash = dto.safeTxHash ?? (isOwnTx ? dto.transaction?.safeTxHash : undefined)

  return safeTxHash ?? `${dto.safe.chainId}:${dto.safe.address}:${dto.root}`
}

const QUEUED_CLOSURE: Partial<Record<DelayedGuardRequestDto['status'], AllowlistQueuedClosure>> = {
  replaced: 'replaced',
  rejected: 'rejected',
}

/**
 * One request as its row shows it: its `requestConfiguration` or `applyConfiguration` queued or processing, the
 * request waiting out, in or past its apply window, or ended. Drafts have no transaction to show.
 */
export const mapDelayedGuardRequest = (
  dto: DelayedGuardRequestDto,
  { operation, resolveToken }: MapOptions,
): ActiveAllowlistPolicy | PendingAllowlistPolicy | undefined => {
  if (!dto.guard || !dto.configurations) return undefined

  const id = toRequestRowId(dto)
  const base = {
    id,
    type: 'allowlist',
    safe: dto.safe,
    enforcement: { via: 'guard', guardAddress: dto.guard },
    enabled: true,
    data: toAllowlistData(dto.configurations, dto.safe.address, resolveToken),
    // The wallet's setup sets both guard slots, so the Safe's spending limits follow the allowlist too.
    spendingLimitsCovered: true,
  } as const
  // An applied setup's record dates from when CGW stored it, as it waited out no delay
  const appliesAt = dto.readyAt ?? (isAppliedSetup(dto) ? dto.createdAt : null)
  const scheduled = (closedAs?: AllowlistScheduledChange['closedAs']): ActiveAllowlistPolicy | undefined =>
    appliesAt === null
      ? undefined
      : {
          ...base,
          status: 'active',
          scheduledChange: {
            operation,
            appliesAt,
            expiresAt: dto.expiresAt ?? undefined,
            requestedAt: dto.requestedAt ?? undefined,
            root: dto.root,
            ...(closedAs ? { closedAs } : {}),
          },
        }
  const transaction = (
    status: PendingAllowlistPolicy['status'],
    step: AllowlistTransactionStep,
  ): PendingAllowlistPolicy => ({
    ...base,
    status,
    operation,
    safeTxHash: dto.transaction?.safeTxHash ?? id,
    nonce: dto.transaction?.nonce ?? 0,
    confirmationsSubmitted: dto.transaction?.confirmations ?? 0,
    confirmationsRequired: dto.transaction?.confirmationsRequired ?? 0,
    proposedAt: dto.transaction?.proposedAt ?? 0,
    expiresAt: dto.expiresAt ?? undefined,
    step,
    root: dto.root,
  })

  switch (dto.status) {
    case 'pending-application':
    case 'delay':
    case 'ready':
    case 'expired':
      return scheduled()

    case 'applied':
    case 'cancelled':
      return scheduled(dto.status)

    case 'configuration-in-signing':
    case 'queued':
      return dto.transaction ? transaction('pending', 'request') : undefined

    case 'application-in-signing':
    case 'application-ready':
      return dto.transaction ? transaction('pending', 'apply') : undefined

    case 'processing':
      return transaction('activating', dto.readyAt === null ? 'request' : 'apply')

    case 'failed':
    case 'replaced':
    case 'rejected': {
      const closedAs = QUEUED_CLOSURE[dto.status]
      return { ...transaction('failed', 'request'), ...(closedAs ? { closedAs } : {}) }
    }

    default:
      return undefined
  }
}

/** What the apply flow needs to replay the request, once CGW knows its configurations. */
export const getApplyAllowlistRequest = (dto: DelayedGuardRequestDto): ApplyAllowlistFlowData | undefined =>
  dto.guard && dto.configurations
    ? {
        chainId: dto.safe.chainId,
        safeAddress: dto.safe.address,
        guardAddress: dto.guard,
        configurations: dto.configurations,
      }
    : undefined

export type MergedDelayedGuardRequests = {
  /** The active rows, each live allowlist followed by the rows of the requests to change it, then the other requests. */
  policies: Policy[]
  /** What the apply flow replays, keyed by the row id that offers it. */
  applyRequests: ReadonlyMap<string, ApplyAllowlistFlowData>
}

export const mergeDelayedGuardRequests = (
  dtos: readonly DelayedGuardRequestDto[],
  active: readonly Policy[],
  resolveToken: (chainId: string, address: string) => PolicyTokenInfo,
): MergedDelayedGuardRequests => {
  const requestRows = new Map<string, Policy[]>()
  const added: Policy[] = []
  const applyRequests = new Map<string, ApplyAllowlistFlowData>()

  for (const dto of dtos) {
    const allowlist = active.find(
      (policy): policy is ActiveAllowlistPolicy =>
        isActiveAllowlistPolicy(policy) && isSamePolicySafe(policy.safe, dto.safe),
    )
    // An applied removal left no rule in force to change.
    const live = allowlist?.awaitingGuardRemoval ? undefined : allowlist

    const isRemoval = !!dto.configurations && isAllowlistRemoval(dto.configurations, dto.safe.address)
    // The rules in force after a setup are the ones it created, not a change to them
    const changesLive = !!live && !isAppliedSetup(dto)
    const resolveRequestToken = (address: string) => resolveToken(dto.safe.chainId, address)
    const row = mapDelayedGuardRequest(dto, {
      operation: isRemoval ? 'remove' : changesLive ? 'update' : 'create',
      resolveToken: resolveRequestToken,
    })
    if (!row) continue

    let data = row.data
    if (live && changesLive && dto.configurations) {
      data = isRemoval
        ? { entries: [], baseline: live.data.entries }
        : applyAllowlistRequest(live.data, dto.configurations, resolveRequestToken)
    }
    const shown: Policy =
      live && row.status === 'active'
        ? { ...live, id: row.id, data, scheduledChange: row.scheduledChange }
        : { ...row, data }
    if (live) requestRows.set(live.id, [...(requestRows.get(live.id) ?? []), shown])
    else added.push(shown)

    const request = getApplyAllowlistRequest(dto)
    if (request) applyRequests.set(shown.id, request)
  }

  return {
    policies: [...active.flatMap((policy) => [policy, ...(requestRows.get(policy.id) ?? [])]), ...added],
    applyRequests,
  }
}
