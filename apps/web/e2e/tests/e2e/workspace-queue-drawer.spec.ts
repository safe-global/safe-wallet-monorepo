import { confirmationsOf } from '../../src/api/transaction-items'
import { test, expect } from '../../src/fixtures/journey.fixture'
import { TxReviewPage } from '../../src/pages/tx-review.page'
import { WorkspaceQueueDrawerPage } from '../../src/pages/workspace-queue-drawer.page'
import { WorkspaceTransactionsPage } from '../../src/pages/workspace-transactions.page'
import { seedQueuedTransfer, seedSafe } from '../../src/seed/safe'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const SAFE_NAME = 'Treasury'
const AMOUNT = '0.001'

test.describe('Workspace queue drawer', { tag: '@e2e' }, () => {
  test('should show the summary and signatures of a queued transfer that a signer opens from its row', async ({
    safePage,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    const recipient = journey.newAddress()
    await seedQueuedTransfer(safe, { nonce: 0, recipient, amount: AMOUNT })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })

    const queue = new WorkspaceTransactionsPage(safePage)
    const drawer = new WorkspaceQueueDrawerPage(safePage)
    await journey.connectAs('bob')
    await queue.goto(workspaceId)
    await drawer.openFrom(queue.row(0))

    await expect(drawer.drawer).toHaveAccessibleName('Transaction #0')
    await expect(drawer.summaryRow('To')).toContainText(recipient)
    await expect(drawer.summaryRow('Amount')).toContainText(AMOUNT)
    await expect(drawer.summaryRow('Nonce')).toContainText('#0')
    await expect(drawer.signatures).toContainText('1/2')
    await expect(drawer.signButton).toBeEnabled()
  })

  test('should close the drawer for the review, and show the new signature in the reopened drawer and on the row, when a second signer signs from the drawer', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 3 })
    await seedQueuedTransfer(safe, { nonce: 0, recipient: journey.newAddress(), amount: AMOUNT })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })

    const queue = new WorkspaceTransactionsPage(safePage)
    const drawer = new WorkspaceQueueDrawerPage(safePage)
    const review = new TxReviewPage(safePage)
    await journey.connectAs('bob')
    await queue.goto(workspaceId)
    await drawer.openFrom(queue.row(0))
    await expect(drawer.signatures).toContainText('1/3')
    await drawer.signButton.click()
    await review.sign()

    await expect(drawer.drawer).toBeHidden()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([2])

    await drawer.openFrom(queue.row(0))

    await expect(drawer.signatures).toContainText('2/3')
    await expect(queue.signatures(queue.row(0))).toHaveAccessibleName('Waiting on others. 2 of 3 signatures')
  })

  test('should step between the queued transactions of a Safe with the drawer arrows, and close the drawer', async ({
    safePage,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    const recipient = journey.newAddress()
    await seedQueuedTransfer(safe, { nonce: 0, recipient, amount: AMOUNT })
    await seedQueuedTransfer(safe, { nonce: 1, recipient, amount: AMOUNT })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })

    const queue = new WorkspaceTransactionsPage(safePage)
    const drawer = new WorkspaceQueueDrawerPage(safePage)
    await journey.connectAs('bob')
    await queue.goto(workspaceId)
    await drawer.openFrom(queue.row(0))
    await expect(drawer.position).toHaveText('1 of 2')
    await expect(drawer.previousButton).toBeDisabled()
    await drawer.nextButton.click()

    await expect(drawer.drawer).toHaveAccessibleName('Transaction #1')
    await expect(drawer.position).toHaveText('2 of 2')
    await expect(drawer.nextButton).toBeDisabled()

    await drawer.previousButton.click()

    await expect(drawer.drawer).toHaveAccessibleName('Transaction #0')
    await expect(drawer.position).toHaveText('1 of 2')

    await drawer.closeButton.click()

    await expect(drawer.drawer).toBeHidden()
    await expect(queue.rows).toHaveCount(2)
  })

  test('should copy the safeTxHash of a queued transfer from the Hashes tab of its transaction data', async ({
    safePage,
    journey,
  }) => {
    const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
    const { safeTxHash } = await seedQueuedTransfer(safe, { nonce: 0, recipient: journey.newAddress(), amount: AMOUNT })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })

    const queue = new WorkspaceTransactionsPage(safePage)
    const drawer = new WorkspaceQueueDrawerPage(safePage)
    await journey.connectAs('bob')
    await queue.goto(workspaceId)
    await drawer.openFrom(queue.row(0))
    await drawer.openTransactionData()

    await expect(drawer.dataTab('Data')).toBeVisible()
    await expect(drawer.dataTab('Hashes')).toBeVisible()
    await expect(drawer.dataTab('JSON')).toBeVisible()

    await safePage.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await drawer.copyHash('safeTxHash')

    await expect.poll(() => drawer.clipboardText()).toBe(safeTxHash)
  })
})
