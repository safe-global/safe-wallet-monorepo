import { confirmationsOf, safeTxHashOf } from '../../src/api/transaction-items'
import { failToSaveProposalNotes, workspaceNoteOf } from '../../src/api/workspace-notes'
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
const AFTER_DELETE_WINDOW_MS = 11 * 60 * 1000

test.describe('Write and read a Workspace note', { tag: '@e2e' }, () => {
  test('should show the note that a member writes on a proposal to another member, in the queue and on the transaction', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    await waitForNativeBalance(safe)
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(true))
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
    expect((await workspaceNoteOf(workspace.session, workspace.id, safe, safeTxHashOf(proposed)))?.text).toBe(NOTE)

    await signInWithEmail(safePage, member.email)
    await journey.connectAs('bob')
    await queue.goto(workspace.id)
    await queue.note(queue.row(0)).click()

    await expect(safePage).toHaveURL(new RegExp(proposed.id))
    await expect(notes.block).toContainText(NOTE)
    await expect(notes.deleteButton).toBeHidden()
  })

  test('should show no note to another Workspace that holds the same Safe', async ({ safePage, journey }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(true))
    const { safeTxHash, txId } = await seedNotedTransfer(workspace, safe, {
      nonce: 0,
      recipient: journey.newAddress(),
      amount: AMOUNT,
      note: NOTE,
    })
    const otherWorkspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(true))

    const queue = new WorkspaceTransactionsPage(safePage)
    const notes = new WorkspaceNotePage(safePage)
    await queue.goto(otherWorkspace.id)

    await expect(queue.rows).toHaveCount(1)
    await expect(queue.notes).toHaveCount(0)
    await notes.openTransaction(safe.prefixedAddress, txId, otherWorkspace.id)
    await expect(notes.block).toBeHidden()
    expect(await workspaceNoteOf(otherWorkspace.session, otherWorkspace.id, safe, safeTxHash)).toBeUndefined()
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

  test('should tell the proposer when the transaction is proposed but its note is not saved', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    await waitForNativeBalance(safe)
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(true))
    await failToSaveProposalNotes(safePage)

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

    await expect(notes.noteNotSavedWarning).toBeVisible()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
  })
})

test.describe('Delete a Workspace note', { tag: '@e2e' }, () => {
  test('should remove the note for every member when its author deletes it within the delete window', async ({
    safePage,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(true))
    const { safeTxHash, txId } = await seedNotedTransfer(workspace, safe, {
      nonce: 0,
      recipient: journey.newAddress(),
      amount: AMOUNT,
      note: NOTE,
    })

    const notes = new WorkspaceNotePage(safePage)
    await notes.openTransaction(safe.prefixedAddress, txId, workspace.id)
    await expect(notes.block).toContainText(NOTE)
    await notes.delete()

    await expect(notes.block).toBeHidden()
    await expect.poll(() => workspaceNoteOf(workspace.session, workspace.id, safe, safeTxHash)).toBeUndefined()
  })

  test('should not offer its author to delete a note once the delete window has passed', async ({
    safePage,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(true))
    const { txId } = await seedNotedTransfer(workspace, safe, {
      nonce: 0,
      recipient: journey.newAddress(),
      amount: AMOUNT,
      note: NOTE,
    })
    await safePage.clock.install({ time: Date.now() + AFTER_DELETE_WINDOW_MS })

    const notes = new WorkspaceNotePage(safePage)
    await notes.openTransaction(safe.prefixedAddress, txId, workspace.id)

    await expect(notes.block).toContainText(NOTE)
    await expect(notes.deleteButton).toBeHidden()
  })
})

test.describe('Workspace notes without them in the plan', { tag: '@e2e' }, () => {
  test('should lock the note field of a new transaction in a Workspace whose plan has no notes', async ({
    safePage,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    await waitForNativeBalance(safe)
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe }, notesPlan(false))

    const queue = new WorkspaceTransactionsPage(safePage)
    const sendTokens = new SendTokensPage(safePage)
    const notes = new WorkspaceNotePage(safePage)
    await queue.goto(workspace.id)
    await queue.startTransfer(SAFE_NAME)
    await sendTokens.fillTransfer({ recipient: journey.newAddress(), amount: AMOUNT })
    await sendTokens.nextButton.click()

    await expect(notes.field).toBeDisabled()
    await expect(notes.field).toHaveAccessibleDescription(/Notes are now private and part of Safe Pro\./)
  })

  test('should hide the text of a note once the plan of its Workspace no longer has notes', async ({
    safePage,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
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
    const notes = new WorkspaceNotePage(safePage)
    await queue.goto(workspace.id)

    await expect(queue.note(queue.row(0))).toHaveAccessibleName(
      'Hidden note for transaction 0. Upgrade to Pro to read.',
    )
    await notes.openTransaction(safe.prefixedAddress, txId, workspace.id)
    await expect(notes.block).toContainText('Note hidden. Upgrade to Pro to read.')
    await expect(notes.block).not.toContainText(NOTE)
  })
})
