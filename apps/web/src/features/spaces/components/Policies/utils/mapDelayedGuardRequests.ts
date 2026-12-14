import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type { PolicyConfigurationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { ConfigurationRequestDto, LinkedTransactionDto } from '@/store/api/gateway/spacePolicies'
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
import { isRejectAccess } from '@/features/policy-guard/public/services/rejectAccess'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  decodeErc20TransferPolicyData,
  ERC20_TRANSFER_SELECTOR,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import type { ApplyAllowlistFlowData } from '../ApplyAllowlistFlow/types'
import { applyAllowlistRequest } from './applyAllowlistRequest'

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

/** A setup configures its root at once: it has no apply window and isn't a change to the rules in force. */
const isSetup = (dto: ConfigurationRequestDto): boolean => dto.kind === 'setup'

const QUEUED_CLOSURE: Partial<Record<ConfigurationRequestDto['status'], AllowlistQueuedClosure>> = {
  replaced: 'replaced',
  rejected: 'rejected',
}

/** The linked apply or guard removal that decides the row: one executed, or one queued for signatures. */
const openTransactionOf = (transactions: readonly LinkedTransactionDto[]): LinkedTransactionDto | undefined =>
  transactions.find((tx) => tx.isExecuted) ?? transactions.find((tx) => tx.safeTxHash !== null)

/**
 * One request as its row shows it, keyed on the Safe transaction CGW stored it for: that transaction, an apply or a
 * guard removal queued or processing, the request waiting out, in or past its apply window, or ended.
 */
export const mapDelayedGuardRequest = (
  dto: ConfigurationRequestDto,
  { operation, resolveToken }: MapOptions,
): ActiveAllowlistPolicy | PendingAllowlistPolicy | undefined => {
  // CGW names the guard once the request executes on it; until then it can only be the chain's.
  const guardAddress = dto.guard ?? getPolicyGuardAddress(dto.safe.chainId)
  if (!guardAddress) return undefined

  const id = dto.safeTxHash
  const base = {
    id,
    type: 'allowlist',
    safe: dto.safe,
    enforcement: { via: 'guard', guardAddress },
    enabled: true,
    data: toAllowlistData(dto.configurations, dto.safe.address, resolveToken),
    // The wallet's setup sets both guard slots, so the Safe's spending limits follow the allowlist too.
    spendingLimitsCovered: true,
  } as const
  // An applied setup's record dates from when CGW stored it, as it waited out no delay
  const appliesAt = dto.readyAt ?? (isSetup(dto) && dto.status === 'applied' ? dto.createdAt : null)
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
    tx: LinkedTransactionDto,
    status: PendingAllowlistPolicy['status'],
    step: AllowlistTransactionStep,
  ): PendingAllowlistPolicy => ({
    ...base,
    status,
    operation,
    safeTxHash: tx.safeTxHash ?? id,
    nonce: tx.nonce ?? 0,
    confirmationsSubmitted: tx.confirmations ?? 0,
    confirmationsRequired: tx.confirmationsRequired ?? 0,
    proposedAt: dto.createdAt,
    expiresAt: dto.expiresAt ?? undefined,
    step,
    root: dto.root,
  })
  const request = dto.transactions.request
  const linked = (transactions: readonly LinkedTransactionDto[], step: AllowlistTransactionStep) => {
    const tx = openTransactionOf(transactions)
    return tx && transaction(tx, tx.isExecuted ? 'activating' : 'pending', step)
  }
  const awaitingGuardRemoval: ActiveAllowlistPolicy = { ...base, status: 'active', awaitingGuardRemoval: true }

  switch (dto.status) {
    case 'queued':
      return transaction(request, 'pending', 'request')

    case 'processing':
      return transaction(request, 'activating', 'request')

    case 'delay':
    case 'ready':
      return linked(dto.transactions.apply, 'apply') ?? scheduled()

    case 'expired':
      return scheduled()

    case 'applied':
    case 'cancelled':
    case 'removed':
      return scheduled(dto.status)

    case 'guard-removal':
      return awaitingGuardRemoval

    case 'guard-removal-pending':
      return linked(dto.transactions.guardRemoval, 'remove-guard') ?? awaitingGuardRemoval

    case 'failed':
    case 'replaced':
    case 'rejected': {
      const closedAs = QUEUED_CLOSURE[dto.status]
      return { ...transaction(request, 'failed', 'request'), ...(closedAs ? { closedAs } : {}) }
    }

    default:
      return undefined
  }
}

/** What the apply flow needs to replay the request, once it is requested on a guard. */
export const getApplyAllowlistRequest = (dto: ConfigurationRequestDto): ApplyAllowlistFlowData | undefined =>
  dto.guard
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
  dtos: readonly ConfigurationRequestDto[],
  active: readonly Policy[],
  resolveToken: (chainId: string, address: string) => PolicyTokenInfo,
): MergedDelayedGuardRequests => {
  const requestRows = new Map<string, Policy[]>()
  const added: Policy[] = []
  const applyRequests = new Map<string, ApplyAllowlistFlowData>()

  for (const dto of dtos) {
    const live = active.find(
      (policy): policy is ActiveAllowlistPolicy =>
        isActiveAllowlistPolicy(policy) && isSamePolicySafe(policy.safe, dto.safe),
    )
    const isRemoval = dto.kind === 'removal'
    const changesLive = !!live && !isSetup(dto)
    const resolveRequestToken = (address: string) => resolveToken(dto.safe.chainId, address)
    const row = mapDelayedGuardRequest(dto, {
      operation: isRemoval ? 'remove' : changesLive ? 'update' : 'create',
      resolveToken: resolveRequestToken,
    })
    if (!row) continue

    let data = row.data
    if (live && changesLive) {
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
