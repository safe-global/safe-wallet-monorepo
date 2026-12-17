import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { PendingPolicyDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type {
  PendingAllowanceChange,
  PendingPolicyOperation,
  PendingSpendingLimitPolicy,
  Policy,
  PolicyAllowance,
  PolicySafe,
  PolicySpender,
  SpendingLimitPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { toPolicyToken } from './toPolicyToken'

type PendingChange = PendingPolicyDto['data']['changes'][number]
type ActiveSpendingLimit = SpendingLimitPolicy & { status: 'active' }

export const isActiveSpendingLimit = (policy: Policy): policy is ActiveSpendingLimit =>
  policy.status === 'active' && policy.type === 'spending-limit'

const findActive = (safe: PolicySafe, moduleAddress: string, active: Policy[]): ActiveSpendingLimit | undefined =>
  active
    .filter(isActiveSpendingLimit)
    .find(
      (policy) =>
        policy.safe.chainId === safe.chainId &&
        sameAddress(policy.safe.address, safe.address) &&
        policy.enforcement.via === 'module' &&
        sameAddress(policy.enforcement.moduleAddress, moduleAddress),
    )

const findActiveAllowance = (
  active: ActiveSpendingLimit | undefined,
  delegate: string,
  token: string,
): PolicyAllowance | undefined =>
  active?.data.spenders
    .find((spender) => sameAddress(spender.spender, delegate))
    ?.allowances.find((allowance) => sameAddress(allowance.token.address, token))

const getOperation = (changes: PendingChange[], active: ActiveSpendingLimit | undefined): PendingPolicyOperation => {
  if (changes.every((change) => change.kind === 'remove-delegate' || change.kind === 'delete-allowance')) {
    return 'remove'
  }

  // An edit re-registers every spender it writes to, so only a delegate or an allowance the policy lacks is new.
  const createsSomething = changes.some(
    (change) =>
      change.kind === 'enable-module' ||
      (change.kind === 'add-delegate' &&
        !active?.data.spenders.some((spender) => sameAddress(spender.spender, change.delegate))) ||
      (change.kind === 'set-allowance' && !findActiveAllowance(active, change.delegate, change.token)),
  )

  return createsSomething ? 'create' : 'update'
}

const toSpenders = (dto: PendingPolicyDto, active: ActiveSpendingLimit | undefined): PolicySpender[] => {
  const byDelegate = new Map<string, PolicySpender>()
  const spenderFor = (delegate: string): PolicySpender => {
    const key = delegate.toLowerCase()
    const spender = byDelegate.get(key) ?? { spender: delegate, allowances: [] }
    byDelegate.set(key, spender)
    return spender
  }
  const findQueuedAllowance = (delegate: string, token: string): PolicyAllowance | undefined =>
    byDelegate.get(delegate.toLowerCase())?.allowances.find((allowance) => sameAddress(allowance.token.address, token))
  // Marked only against an active policy, like the edit flow: a brand-new policy changes nothing that exists.
  const upsertAllowance = (delegate: string, allowance: PolicyAllowance, change: PendingAllowanceChange) => {
    const { allowances } = spenderFor(delegate)
    const marked = active ? { ...allowance, change } : allowance
    const index = allowances.findIndex((existing) => sameAddress(existing.token.address, allowance.token.address))
    if (index === -1) {
      allowances.push(marked)
    } else {
      allowances[index] = marked
    }
  }

  for (const change of dto.data.changes) {
    switch (change.kind) {
      // Re-enabling an unenforced policy's module applies its indexed limits again, unchanged.
      case 'enable-module':
        if (active && !active.enabled) {
          active.data.spenders.forEach(({ spender, isActive, allowances }) => {
            const queued = spenderFor(spender)
            queued.isActive = isActive
            queued.allowances.push(...allowances.map((allowance) => ({ ...allowance })))
          })
        }
        break
      case 'add-delegate':
        spenderFor(change.delegate)
        break
      case 'remove-delegate': {
        const current = active?.data.spenders.find((spender) => sameAddress(spender.spender, change.delegate))
        spenderFor(change.delegate)
        // Upserted: the edit flow deletes each allowance before it unlinks the delegate.
        current?.allowances.forEach((allowance) => upsertAllowance(change.delegate, allowance, 'removed'))
        break
      }
      case 'set-allowance': {
        // A used limit is edited as reset then set, so the set starts from the reset allowance, not the active one.
        const current =
          findQueuedAllowance(change.delegate, change.token) ??
          findActiveAllowance(active, change.delegate, change.token)
        const spent = current?.spent ?? '0'
        const remaining = BigInt(change.amount) - BigInt(spent)

        upsertAllowance(
          change.delegate,
          {
            token: toPolicyToken(change.token, change.tokenMetadata),
            amount: change.amount,
            spent,
            remaining: (remaining > 0n ? remaining : 0n).toString(),
            resetPeriodMinutes: change.resetPeriodMinutes,
            resetsAtMinute: change.resetPeriodMinutes === 0 ? null : (current?.resetsAtMinute ?? null),
          },
          findActiveAllowance(active, change.delegate, change.token) ? 'changed' : 'added',
        )
        break
      }
      case 'reset-allowance': {
        const current =
          findQueuedAllowance(change.delegate, change.token) ??
          findActiveAllowance(active, change.delegate, change.token)
        if (current) {
          upsertAllowance(
            change.delegate,
            { ...current, spent: '0', remaining: current.amount },
            current.change ?? 'changed',
          )
        }
        break
      }
      case 'delete-allowance': {
        const current = findActiveAllowance(active, change.delegate, change.token)
        if (current) {
          upsertAllowance(change.delegate, current, 'removed')
        }
        break
      }
    }
  }

  return [...byDelegate.values()]
}

/** The id CGW's transactions endpoint knows a queued Safe transaction by. */
export const getPendingTxId = ({ safe, safeTxHash }: Pick<PendingSpendingLimitPolicy, 'safe' | 'safeTxHash'>): string =>
  `multisig_${safe.address}_${safeTxHash}`

/** One row per queued transaction and module, shown beside the active rows. */
export const mapPendingPolicies = (dtos: PendingPolicyDto[], active: Policy[]): PendingSpendingLimitPolicy[] =>
  dtos.flatMap((dto) => {
    if (dto.type !== 'spending-limit' || dto.data.changes.length === 0) {
      return []
    }

    const current = findActive(dto.safe, dto.enforcement.moduleAddress, active)
    const operation = getOperation(dto.data.changes, current)
    const enablesModule = dto.data.changes.some((change) => change.kind === 'enable-module')

    return [
      {
        id: `pending:${dto.safe.chainId}:${dto.safeTxHash}:${dto.data.module}`,
        type: 'spending-limit',
        status: 'pending',
        safe: dto.safe,
        enforcement: dto.enforcement,
        enabled: enablesModule || (current?.enabled ?? true),
        operation,
        safeTxHash: dto.safeTxHash,
        nonce: dto.nonce,
        confirmationsSubmitted: dto.confirmations,
        confirmationsRequired: dto.confirmationsRequired,
        proposedAt: dto.proposedAt,
        data: { spenders: toSpenders(dto, current) },
      },
    ]
  })

const isAllowanceIndexed = (queued: PolicyAllowance, indexed: PolicyAllowance | undefined): boolean =>
  indexed !== undefined &&
  indexed.amount === queued.amount &&
  indexed.resetPeriodMinutes === queued.resetPeriodMinutes &&
  (queued.spent !== '0' || indexed.spent === '0')

/** Whether the active rows already show what an executed queued row changed. */
export const isPendingChangeIndexed = (row: PendingSpendingLimitPolicy, active: Policy[]): boolean => {
  const current =
    row.enforcement.via === 'module' ? findActive(row.safe, row.enforcement.moduleAddress, active) : undefined
  const findSpender = (delegate: string) =>
    current?.data.spenders.find((spender) => sameAddress(spender.spender, delegate))

  if (row.operation === 'remove') {
    return row.data.spenders.every(({ spender, allowances }) =>
      allowances.length === 0
        ? !findSpender(spender)
        : allowances.every((allowance) => !findActiveAllowance(current, spender, allowance.token.address)),
    )
  }

  return (
    current !== undefined &&
    current.enabled === row.enabled &&
    row.data.spenders.every(({ spender, allowances }) => {
      // A spender whose every limit is being removed leaves the active rows altogether.
      const isLeaving = allowances.length > 0 && allowances.every((allowance) => allowance.change === 'removed')

      return (
        (isLeaving || findSpender(spender) !== undefined) &&
        allowances.every((allowance) => {
          const indexed = findActiveAllowance(current, spender, allowance.token.address)
          return allowance.change === 'removed' ? indexed === undefined : isAllowanceIndexed(allowance, indexed)
        })
      )
    })
  )
}
