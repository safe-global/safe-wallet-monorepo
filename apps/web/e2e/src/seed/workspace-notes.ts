/**
 * Workspace notes: the plans that grant them or not, notes proposed through the gateway, and the members who read them.
 */
import type { SpaceProposedTransaction } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { proposalBody } from '../../environment/scenarios/gateway.mjs'
import { waitForQueued } from '../../environment/scenarios/indexing.mjs'
import {
  acceptInvite,
  createEmailSession,
  gatewayRequest,
  inviteMember,
  uniqueEmail,
  type EmailSession,
} from '../fixtures/email-session'
import { ethTransfer, type QueuedTransaction, type SeededSafe } from './safe'
import type { BusinessWorkspace, WorkspaceSubscription } from './workspace'

/** A plan whose Stripe metadata grants Workspace notes, or explicitly leaves them out */
export const notesPlan = (included: boolean): WorkspaceSubscription => ({
  metadata: { FEATURE_WORKSPACE_NOTES: String(included) },
})

/**
 * Proposes an ETH transfer signed by the Safe's context signer through the Workspace, with `note`, as the Workspace's
 * admin, and waits until it is in the CGW queue.
 */
export async function seedNotedTransfer(
  workspace: BusinessWorkspace,
  safe: SeededSafe,
  { nonce, recipient, amount, note }: { nonce: number; recipient: string; amount: string; note: string },
): Promise<QueuedTransaction> {
  const { context } = safe
  const transaction = await context.safe.createTransaction({
    transactions: [ethTransfer(recipient, amount)],
    options: { nonce },
  })
  const signed = await context.safe.signTransaction(transaction)
  const hash = await context.safe.getTransactionHash(signed)
  const proposed = (await gatewayRequest(
    workspace.session,
    'POST',
    `/v1/spaces/${workspace.id}/transactions/${context.chainId}/${safe.address}/propose`,
    {
      ...proposalBody({
        data: signed.data,
        hash,
        sender: context.signer.address,
        signature: signed.encodedSignatures(),
      }),
      workspaceNote: note,
    },
  )) as SpaceProposedTransaction
  if (!proposed.workspaceNote) {
    throw new Error(`CGW proposed ${hash} without its Workspace note`)
  }
  await waitForQueued(context.env, context, [hash])
  return { safeTxHash: hash, txId: `multisig_${safe.address}_${hash}` }
}

/** Invites a new email user into the Workspace as a member named `name`, who accepts. */
export async function seedWorkspaceMember(workspace: BusinessWorkspace, name: string): Promise<EmailSession> {
  const email = uniqueEmail('workspace-member')
  await inviteMember(workspace.session, workspace.id, { email, name })
  const member = await createEmailSession(email)
  await acceptInvite(member, workspace.id, name)
  return member
}
