import { buildContractSignature, buildSignatureBytes } from '@safe-global/protocol-kit'
import type { QueuedItemPage } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { SigningMethod } from '@safe-global/types-kit'
import { SigningKey } from 'ethers'
import { confirmInQueue } from '../../environment/scenarios/gateway.mjs'
import { waitUntil } from '../../environment/scenarios/indexing.mjs'
import { confirmationsOf, transactionsIn } from '../api/transaction-items'
import type { Journey } from '../fixtures/journey.fixture'
import type { MetaTransactionData } from '@safe-global/types-kit'
import {
  ethTransfer,
  seedQueuedTokenTransfer,
  seedQueuedTransaction,
  seedQueuedTransfer,
  seedSafe,
  type QueuedTransaction,
  type SeededSafe,
} from './safe'

const hasConfirmations = (queue: QueuedItemPage, txId: string, count: number): boolean =>
  transactionsIn(queue).some((tx) => tx.id === txId && confirmationsOf(tx) === count)

/** Proposes an ETH transfer signed by Alice and Bob, and waits until the CGW queue shows both signatures. */
export async function seedSignedTransfer(
  journey: Journey,
  safe: SeededSafe,
  transfer: { nonce: number; recipient: string; amount: string },
): Promise<QueuedTransaction> {
  return confirmAsBob(journey, safe, await seedQueuedTransfer(safe, transfer))
}

/** Proposes a transfer of `amount` base units of `token` signed by the context signer and Bob, and waits until the CGW queue shows both signatures. */
export async function seedSignedTokenTransfer(
  journey: Journey,
  safe: SeededSafe,
  transfer: { nonce: number; token: string; recipient: string; amount: bigint },
): Promise<QueuedTransaction> {
  return confirmAsBob(journey, safe, await seedQueuedTokenTransfer(safe, transfer))
}

/** Proposes `transactions` signed by the context signer and Bob, and waits until the CGW queue shows both signatures. */
export async function seedSignedTransaction(
  journey: Journey,
  safe: SeededSafe,
  transaction: { nonce: number; transactions: MetaTransactionData[] },
): Promise<QueuedTransaction> {
  return confirmAsBob(journey, safe, await seedQueuedTransaction(safe, transaction))
}

async function confirmAsBob(journey: Journey, safe: SeededSafe, queued: QueuedTransaction): Promise<QueuedTransaction> {
  const { context } = safe
  // CGW rejects eth_sign, so Bob signs the safeTxHash (already the EIP-712 digest) without a message prefix
  const signature = new SigningKey(journey.owners.bob.privateKey).sign(queued.safeTxHash).serialized
  await confirmInQueue(context, queued.safeTxHash, signature)
  await waitUntil(context.env, `${context.path}/transactions/queued`, (queue: QueuedItemPage) =>
    hasConfirmations(queue, queued.txId, 2),
  )
  return queued
}

/**
 * Deploys a 2/2 Safe of Alice and a parent Safe (1/1 of Bob), and proposes an ETH transfer to a new address signed
 * by Alice. The parent confirms it with an EIP-1271 contract signature, built by protocol-kit as a parent Safe owner
 * would. Waits until the CGW queue shows both signatures.
 */
export async function seedTransferWithContractSignature(
  journey: Journey,
  amount: string,
): Promise<{ safe: SeededSafe; recipient: string }> {
  const parent = await seedSafe(journey, { owners: ['bob'], threshold: 1 })
  const safe = await seedSafe(journey, { owners: ['alice', parent], threshold: 2 })
  const transfer = { recipient: journey.newAddress(), amount }
  const queued = await seedQueuedTransfer(safe, { nonce: 0, ...transfer })

  const transaction = await safe.context.safe.createTransaction({
    transactions: [ethTransfer(transfer.recipient, transfer.amount)],
    options: { nonce: 0 },
  })
  const signedByParentOwner = await parent.context.safe.signTransaction(
    transaction,
    SigningMethod.SAFE_SIGNATURE,
    safe.address,
  )
  const contractSignature = await buildContractSignature([...signedByParentOwner.signatures.values()], parent.address)
  await confirmInQueue(safe.context, queued.safeTxHash, buildSignatureBytes([contractSignature]))
  await waitUntil(journey.env, `${safe.context.path}/transactions/queued`, (queue: QueuedItemPage) =>
    hasConfirmations(queue, queued.txId, 2),
  )
  return { safe, recipient: transfer.recipient }
}
