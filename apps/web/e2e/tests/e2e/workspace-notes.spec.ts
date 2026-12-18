import { confirmationsOf, safeTxHashOf } from '../../src/api/transaction-items'
import { workspaceNoteOf } from '../../src/api/workspace-notes'
import { signInWithEmail, storeSubscription } from '../../src/fixtures/email-session'
import { test, expect } from '../../src/fixtures/journey.fixture'
import { NestedTxSuccessPage } from '../../src/pages/nested-tx-success.page'
import { SendTokensPage } from '../../src/pages/send-tokens.page'
import { TxReviewPage } from '../../src/pages/tx-review.page'
import { WorkspaceNotePage } from '../../src/pages/workspace-note.page'
import { WorkspaceTransactionsPage } from '../../src/pages/workspace-transactions.page'
import { seedNestedSafe, seedSafe } from '../../src/seed/safe'
import { waitForNativeBalance } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'
import { notesPlan, seedNotedTransfer, seedWorkspaceMember } from '../../src/seed/workspace-notes'

const SAFE_NAME = 'Treasury'
const PARENT_SAFE_NAME = 'Board'
const MEMBER_NAME = 'Bob'
const AMOUNT = '0.001'
const NOTE = 'Invoice 2026-118, approved by finance on Monday'

test.describe('Workspace notes', { tag: '@e2e' }, () => {
  test('should show the note that a member writes on a proposal to another member, in the queue and on the transaction, until its author deletes it', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    await waitForNativeBalance(safe)
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(true))
    const author = workspace.session
    const member = await seedWorkspaceMember(workspace, MEMBER_NAME)

    const queue = new WorkspaceTransactionsPage(safePage)
    const sendTokens = new SendTokensPage(safePage)
    const review = new TxReviewPage(safePage)
    const notes = new WorkspaceNotePage(safePage)
    await queue.goto(workspace.id)
    await queue.startTransfer(SAFE_NAME)
    await sendTokens.fillTransfer({ recipient: journey.newAddress(), amount: AMOUNT })
    await sendTokens.nextButton.click()
    await notes.write(NOTE)
    await review.sign()

    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    const [proposed] = await safeApiClient.getQueued(safe.address)
    const safeTxHash = safeTxHashOf(proposed)
    expect((await workspaceNoteOf(workspace.session, workspace.id, safe, safeTxHash))?.text).toBe(NOTE)

    await signInWithEmail(safePage, member.email)
    await journey.connectAs('bob')
    await queue.goto(workspace.id)
    await queue.showNote(queue.row(0))
    await expect(queue.noteTooltip).toContainText(NOTE)
    await queue.note(queue.row(0)).click()
    await expect(safePage).toHaveURL(new RegExp(proposed.id))
    await expect(notes.block).toContainText(NOTE)
    await expect(notes.deleteButton).toBeHidden()

    await signInWithEmail(safePage, author.email)
    await journey.connectAs('alice')
    await notes.openTransaction(safe.prefixedAddress, proposed.id, workspace.id)
    await notes.delete()

    await expect(notes.block).toBeHidden()
    await expect.poll(() => workspaceNoteOf(workspace.session, workspace.id, safe, safeTxHash)).toBeUndefined()
    await queue.goto(workspace.id)
    await expect(queue.rows).toHaveCount(1)
    await expect(queue.notes).toHaveCount(0)
  })

  test('should put the note of a nested proposal on the child transaction, not on the approval of the parent Safe', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    const { parent, child } = await seedNestedSafe(journey, {
      parent: { owners: ['alice'], threshold: 1 },
      child: { owners: ['parent'], threshold: 1 },
    })
    await waitForNativeBalance(child)
    const workspace = await seedBusinessWorkspace(
      safePage,
      { [SAFE_NAME]: child, [PARENT_SAFE_NAME]: parent },
      notesPlan(true),
    )

    const queue = new WorkspaceTransactionsPage(safePage)
    const sendTokens = new SendTokensPage(safePage)
    const review = new TxReviewPage(safePage)
    const notes = new WorkspaceNotePage(safePage)
    await queue.goto(workspace.id)
    await queue.startTransfer(SAFE_NAME)
    await sendTokens.fillTransfer({ recipient: journey.newAddress(), amount: AMOUNT })
    await sendTokens.nextButton.click()
    await review.waitForSigner(parent.address, PARENT_SAFE_NAME)
    await notes.write(NOTE)
    await review.sign()

    await expect(new NestedTxSuccessPage(safePage).status).toHaveText('One more step in the parent Safe')
    await expect.poll(async () => (await safeApiClient.getQueued(child.address)).length).toBe(1)
    await expect.poll(async () => (await safeApiClient.getQueued(parent.address)).length).toBe(1)
    const [childTransaction] = await safeApiClient.getQueued(child.address)
    const [parentTransaction] = await safeApiClient.getQueued(parent.address)
    expect((await workspaceNoteOf(workspace.session, workspace.id, child, safeTxHashOf(childTransaction)))?.text).toBe(
      NOTE,
    )
    expect(
      await workspaceNoteOf(workspace.session, workspace.id, parent, safeTxHashOf(parentTransaction)),
    ).toBeUndefined()
    await queue.goto(workspace.id)
    await expect(queue.rows).toHaveCount(2)
    await expect(queue.notes).toHaveCount(1)
    await queue.notes.click()
    await expect(safePage).toHaveURL(new RegExp(childTransaction.id))
    await expect(notes.block).toContainText(NOTE)
  })

  test('should hide existing notes and lock new ones once the plan of the Workspace no longer has notes', async ({
    safePage,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    await waitForNativeBalance(safe)
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(true))
    const { safeTxHash, txId } = await seedNotedTransfer(workspace, safe, {
      nonce: 0,
      recipient: journey.newAddress(),
      amount: AMOUNT,
      note: NOTE,
    })
    await storeSubscription(workspace.session, workspace.id, notesPlan(false))
    await expect
      .poll(async () => (await workspaceNoteOf(workspace.session, workspace.id, safe, safeTxHash))?.hidden, {
        timeout: 30_000,
      })
      .toBe(true)

    const queue = new WorkspaceTransactionsPage(safePage)
    const sendTokens = new SendTokensPage(safePage)
    const notes = new WorkspaceNotePage(safePage)
    await queue.goto(workspace.id)
    await expect(queue.note(queue.row(0))).toHaveAccessibleName(
      'Hidden note for transaction 0. Upgrade to Pro to read.',
    )
    await notes.openTransaction(safe.prefixedAddress, txId, workspace.id)
    await expect(notes.block).toContainText('Note hidden. Upgrade to Pro to read.')
    await expect(notes.block).not.toContainText(NOTE)

    await queue.goto(workspace.id)
    await queue.startTransfer(SAFE_NAME)
    await sendTokens.fillTransfer({ recipient: journey.newAddress(), amount: AMOUNT })
    await sendTokens.nextButton.click()
    await expect(notes.field).toBeDisabled()
    await expect(notes.field).toHaveAccessibleDescription(/Notes are now private and part of Safe Pro\./)
  })
})
