import uniqBy from 'lodash/uniqBy'
import {
  getPolicyStatus,
  isSamePolicySafe,
  isSpendingLimitPolicy,
  type Policy,
  type PolicySafe,
  type PolicyTokenInfo,
} from '@safe-global/views/features/spaces/components/Policies/types'
import type { TokenOption } from '@/utils/tokenOptions'

const isActiveOrQueued = (policy: Policy): policy is Extract<Policy, { type: 'spending-limit' }> =>
  isSpendingLimitPolicy(policy) &&
  (policy.status === 'pending' ? policy.enabled && policy.operation !== 'remove' : getPolicyStatus(policy) === 'active')

/** The tokens of the active and queued spending limits on `safe`, each once. */
export const getSpendingLimitTokens = (policies: readonly Policy[], safe: PolicySafe): PolicyTokenInfo[] =>
  uniqBy(
    policies
      .filter(isActiveOrQueued)
      .filter((policy) => isSamePolicySafe(policy.safe, safe))
      .flatMap(({ data }) =>
        data.spenders
          .filter(({ isActive }) => isActive !== false)
          .flatMap(({ allowances }) =>
            allowances.filter(({ change }) => change !== 'removed').map(({ token }) => token),
          ),
      ),
    ({ address }) => address.toLowerCase(),
  )

/** A spending limit's token as a pickable option, for one the Safe neither holds nor finds among the popular ones. */
export const toSpendingLimitTokenOption = ({ address, symbol, decimals, logoUri }: PolicyTokenInfo): TokenOption => ({
  address,
  symbol,
  name: '',
  decimals,
  logoUri: logoUri ?? undefined,
  group: 'custom',
})
