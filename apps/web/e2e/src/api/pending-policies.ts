/**
 * The pending policies that CGW serves a member of a Workspace.
 */
import type { SpacePoliciesGetPendingPoliciesV1ApiResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { gatewayRequest } from '../fixtures/email-session'
import { expect } from '../fixtures/test.fixture'
import type { SeededSafe } from '../seed/safe'
import type { BusinessWorkspace } from '../seed/workspace'

async function readyTimesOf({ id, session }: BusinessWorkspace, safe: SeededSafe): Promise<Array<number | null>> {
  const query = new URLSearchParams({ types: 'erc20-transfer', safes: `${safe.context.chainId}:${safe.address}` })
  const policies = (await gatewayRequest(
    session,
    'GET',
    `/v1/spaces/${id}/policies/pending?${query}`,
  )) as SpacePoliciesGetPendingPoliciesV1ApiResponse
  return policies.flatMap((policy) => (policy.kind === 'delayed-guard-policies' ? [policy.readyAt] : []))
}

/** Waits until CGW, which caches the indexer's answer, serves the Safe's only requested change with `readyAt`. */
export async function waitForReadyAt(workspace: BusinessWorkspace, safe: SeededSafe, readyAt: number): Promise<void> {
  await expect
    .poll(() => readyTimesOf(workspace, safe), { message: 'CGW does not serve the new ready time of the request' })
    .toEqual([readyAt])
}
