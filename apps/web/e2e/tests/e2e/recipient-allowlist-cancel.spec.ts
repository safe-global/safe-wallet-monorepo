import { Wallet, parseUnits } from 'ethers'
import { waitForReadyAt } from '../../src/api/pending-policies'
import { confirmationsOf, nonceOf } from '../../src/api/transaction-items'
import { tokenBalanceOf } from '../../src/chain/balances'
import {
  RECIPIENT_PERMISSION,
  expireConfigurationRequest,
  readConfigurationRequest,
  readGuardSlots,
  readUsdcPermission,
  skipDelayUntil,
  waitForConfigurationRequest,
} from '../../src/chain/policy-guard'
import { test, expect } from '../../src/fixtures/journey.fixture'
import { PoliciesPage } from '../../src/pages/policies.page'
import { RecipientAllowlistPage } from '../../src/pages/recipient-allowlist.page'
import { SafeShieldPage } from '../../src/pages/safe-shield.page'
import { TxHistoryPage } from '../../src/pages/tx-history.page'
import { TxQueuePage } from '../../src/pages/tx-queue.page'
import { TxReviewPage } from '../../src/pages/tx-review.page'
import { WorkspaceTransactionsPage } from '../../src/pages/workspace-transactions.page'
import {
  POLICY_GUARD,
  changeRootOf,
  registerAllowlist,
  removalRootOf,
  seedAllowlist,
  seedPolicySafe,
} from '../../src/seed/policy-guard'
import { seedProposer } from '../../src/seed/proposers'
import { seedSignedTokenTransfer } from '../../src/seed/signatures'
import { short } from '../../environment/scenarios/chain.mjs'
import { SEPOLIA_USDC } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const SAFE_NAME = 'Treasury'
const CGW_POLICY_CACHE_TIMEOUT_MS = 90_000
const REQUEST_CALLS = [/requestConfiguration/]
const APPLY_CALLS = [/applyConfiguration/]
const CANCEL_CALLS = [/invalidateRoot/]
const USDC_TRANSFER = parseUnits('1', SEPOLIA_USDC.decimals)

test.describe('Cancel of a recipient allowlist change', { tag: '@e2e' }, () => {
  test('should, when a signer cancels a requested edit during the delay and two signers execute the cancel, show the cancel through each status and keep the rules in force', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    const safeShield = new SafeShieldPage(safePage)
    const queue = new TxQueuePage(safePage)
    const history = new TxHistoryPage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the edit that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.cancelEditButton.click()
    await expect(allowlist.cancelSummary).toContainText('Cancel the requested edit of the allowlist.')
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await expect(
      safeShield.policyPass,
      'Safe Shield does not show that the guard lets the cancel through',
    ).toBeVisible()
    await expect(safeShield.threatFindings, 'Safe Shield flags the cancel as a threat').toHaveCount(0)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await expect(allowlist.panel).toContainText('The edit is cancelled once this transaction is executed.')
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The signed cancel changed the status of the edit',
    ).toContainText('In delay')
    await expect(
      allowlist.changeRow(safe.address, 'cancel-edit'),
      'The Policies page does not list the cancel that the first owner signed',
    ).toContainText('Pending · 1/2')

    const cancelNonce = await safeApiClient.getNonce(safe.address)
    await queue.goto(safe.prefixedAddress)
    await queue.transactionWithNonce(cancelNonce).click()
    await expect(
      allowlist.safeTransactionCalls,
      'The queue of the Safe does not show the cancel as a call to the policy guard',
    ).toHaveText(CANCEL_CALLS)
    await policies.goto(workspaceId)

    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('A cancel of this edit is queued.')
    await expect(allowlist.cancelEditButton, 'The panel of the edit offers a second cancel').toHaveCount(0)
    await allowlist.viewCancelButton.click()
    await expect(allowlist.panelStatus, 'View cancel does not open the panel of the cancel').toContainText(
      'Pending · 1/2',
    )
    await allowlist.closePanel()

    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'cancel-edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndChooseSign()
    await review.signButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the cancel with all its signatures as ready to execute',
    ).toContainText('Ready to execute', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.closePanel()
    await expect(allowlist.changeRow(safe.address, 'cancel-edit')).toContainText('Ready to execute')

    await allowlist.openPanel(safe.address, 'cancel-edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed cancel as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'cancel-edit'),
      'The Policies page does not show the executed cancel as processing',
    ).toContainText('Processing')
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('The cancel of this edit is executed, so it can no longer be applied.')
    await expect(allowlist.disabledPanelAction).toBeVisible()
    await allowlist.closePanel()

    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard did not cancel the requested edit' })
      .toBe(0)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'INVALIDATED' }] })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page still lists the cancelled edit or its cancel',
    ).toHaveCount(0, { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.openPanel(safe.address)
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(1)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(current))
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.NONE)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)

    await history.goto(safe.prefixedAddress)
    await history.expand(history.transactionWithNonce(cancelNonce))
    await expect(
      allowlist.safeTransactionCalls,
      'The history of the Safe does not show the executed cancel as a call to the policy guard',
    ).toHaveText(CANCEL_CALLS)
  })

  test('should, when a proposer proposes the cancel of a requested edit during the delay and two signers sign and execute it, keep the rules in force', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    await seedProposer(safe, { delegate: journey.owners.dave, delegator: journey.owners.alice })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the edit that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await journey.connectAs('dave')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.cancelEditButton.click()
    await expect(allowlist.cancelSummary).toContainText('Cancel the requested edit of the allowlist.')
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.propose()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the cancel that the proposer proposed without a signature',
    ).toContainText('Pending · 0/2')
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The proposed cancel changed the status of the edit',
    ).toContainText('In delay')
    await expect(
      allowlist.changeRow(safe.address, 'cancel-edit'),
      'The Policies page does not list the cancel that the proposer proposed',
    ).toContainText('Pending · 0/2')

    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'cancel-edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
      { timeout: CGW_POLICY_CACHE_TIMEOUT_MS },
    )
    await allowlist.closePanel()

    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'cancel-edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed cancel as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'cancel-edit'),
      'The Policies page does not show the executed cancel as processing',
    ).toContainText('Processing')

    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard did not cancel the requested edit' })
      .toBe(0)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'INVALIDATED' }] })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page still lists the cancelled edit or its cancel',
    ).toHaveCount(0, { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.row(safe.address)).toContainText('Active')
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.NONE)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a signer cancels a requested removal during the delay and two signers execute the cancel, show the cancel through each status and keep the allowlist active', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the removal that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the executed removal request as processing',
    ).toContainText('Processing')
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, removal)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: removal.root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'removal'),
      'The Policies page does not show the requested removal as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.cancelRemovalButton.click()
    await expect(allowlist.cancelSummary).toContainText('Cancel the requested removal of the allowlist.')
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await expect(allowlist.panel).toContainText('The removal is cancelled once this transaction is executed.')
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'removal'),
      'The signed cancel changed the status of the removal',
    ).toContainText('In delay')
    await expect(
      allowlist.changeRow(safe.address, 'cancel-removal'),
      'The Policies page does not list the cancel that the first owner signed',
    ).toContainText('Pending · 1/2')

    await allowlist.openPanel(safe.address, 'removal')
    await expect(allowlist.panel).toContainText('A cancel of this removal is queued.')
    await expect(allowlist.cancelRemovalButton, 'The panel of the removal offers a second cancel').toHaveCount(0)
    await allowlist.viewCancelButton.click()
    await expect(allowlist.panelStatus, 'View cancel does not open the panel of the cancel').toContainText(
      'Pending · 1/2',
    )
    await allowlist.closePanel()

    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'cancel-removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndChooseSign()
    await review.signButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the cancel with all its signatures as ready to execute',
    ).toContainText('Ready to execute', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.closePanel()
    await expect(allowlist.changeRow(safe.address, 'cancel-removal')).toContainText('Ready to execute')

    await allowlist.openPanel(safe.address, 'cancel-removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed cancel as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'cancel-removal'),
      'The Policies page does not show the executed cancel as processing',
    ).toContainText('Processing')
    await allowlist.openPanel(safe.address, 'removal')
    await expect(allowlist.panel).toContainText(
      'The cancel of this removal is executed, so it can no longer be applied.',
    )
    await expect(allowlist.disabledPanelAction).toBeVisible()
    await allowlist.closePanel()

    await expect
      .poll(() => readConfigurationRequest(env, removal), { message: 'The guard did not cancel the requested removal' })
      .toBe(0)
    await registerAllowlist(safe, {
      allowlist: inForce,
      roots: [{ root: removal.root, readyAt, status: 'INVALIDATED' }],
    })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page still lists the cancelled removal or its cancel',
    ).toHaveCount(0, { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.openPanel(safe.address)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(recipient))
    await expect(allowlist.removeButton, 'The panel does not offer a new removal').toBeEnabled()
    expect(await readGuardSlots(env, safe.address)).toEqual({
      transactionGuard: POLICY_GUARD,
      moduleGuard: POLICY_GUARD,
    })
    expect(await readUsdcPermission(env, safe.address, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a proposer proposes the cancel of a requested removal during the delay and two signers sign and execute it, keep the allowlist active', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    await seedProposer(safe, { delegate: journey.owners.dave, delegator: journey.owners.alice })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the removal that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the executed removal request as processing',
    ).toContainText('Processing')
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, removal)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: removal.root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'removal'),
      'The Policies page does not show the requested removal as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await journey.connectAs('dave')
    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.cancelRemovalButton.click()
    await expect(allowlist.cancelSummary).toContainText('Cancel the requested removal of the allowlist.')
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.propose()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the cancel that the proposer proposed without a signature',
    ).toContainText('Pending · 0/2')
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'removal'),
      'The proposed cancel changed the status of the removal',
    ).toContainText('In delay')
    await expect(
      allowlist.changeRow(safe.address, 'cancel-removal'),
      'The Policies page does not list the cancel that the proposer proposed',
    ).toContainText('Pending · 0/2')

    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'cancel-removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
      { timeout: CGW_POLICY_CACHE_TIMEOUT_MS },
    )
    await allowlist.closePanel()

    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'cancel-removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed cancel as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'cancel-removal'),
      'The Policies page does not show the executed cancel as processing',
    ).toContainText('Processing')

    await expect
      .poll(() => readConfigurationRequest(env, removal), { message: 'The guard did not cancel the requested removal' })
      .toBe(0)
    await registerAllowlist(safe, {
      allowlist: inForce,
      roots: [{ root: removal.root, readyAt, status: 'INVALIDATED' }],
    })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page still lists the cancelled removal or its cancel',
    ).toHaveCount(0, { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.row(safe.address)).toContainText('Active')
    expect(await readGuardSlots(env, safe.address)).toEqual({
      transactionGuard: POLICY_GUARD,
      moduleGuard: POLICY_GUARD,
    })
    expect(await readUsdcPermission(env, safe.address, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when the cancel of an edit is executed while the apply of the edit waits in the queue, take the apply out of the queue and keep the rules in force', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the edit that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await skipDelayUntil(env, safePage, request, readyAt)
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the apply that the first owner signed').toContainText(
      'Apply pending · 1/2',
    )
    await allowlist.cancelEditButton.click()
    await expect(
      allowlist.cancelSummary,
      'The review does not say that the cancel takes the nonce of the queued apply',
    ).toContainText('Only one of the apply and the cancel can be executed.')
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await expect(allowlist.panel).toContainText('Only one of the apply and the cancel can be executed.')
    await allowlist.closePanel()
    await expect(allowlist.changeRow(safe.address, 'edit')).toContainText('Apply pending · 1/2')
    await expect(allowlist.changeRow(safe.address, 'cancel-edit')).toContainText('Pending · 1/2')
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf), {
        message: 'The queue does not hold the apply and the cancel, each with one signature',
      })
      .toEqual([1, 1])
    const [firstNonce, secondNonce] = (await safeApiClient.getQueued(safe.address)).map(nonceOf)
    expect(secondNonce, 'The cancel did not take the nonce of the queued apply').toBe(firstNonce)

    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'cancel-edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed cancel as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(nonceOf), {
        message: 'The queue still holds the apply whose nonce the cancel took',
      })
      .toEqual([])
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('The cancel of this edit is executed, so it can no longer be applied.')
    await expect(
      allowlist.disabledPanelAction,
      'The panel still lets the owners apply the cancelled edit',
    ).toBeVisible()
    await allowlist.closePanel()

    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard did not cancel the requested edit' })
      .toBe(0)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'INVALIDATED' }] })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page still lists the cancelled edit or its cancel',
    ).toHaveCount(0, { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.row(safe.address)).toContainText('Active')
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.NONE)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when the apply of an edit is executed while the cancel of the edit waits in the queue, take the cancel out of the queue and apply the edit', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const changed = { token: SEPOLIA_USDC.address, recipients: [current, added] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const workspace = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspace.id)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the edit that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.cancelEditButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await allowlist.closePanel()

    const passedReadyAt = await skipDelayUntil(env, safePage, request, readyAt)
    // CGW lists a fully signed apply as queued only once its own clock has passed the ready time
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt: passedReadyAt, status: 'PENDING' }] })
    await waitForReadyAt(workspace, safe, passedReadyAt)
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('A cancel of this edit is queued.')
    await expect(
      allowlist.reviewTransactionButton,
      'The panel does not offer the apply while the cancel waits for signatures',
    ).toBeEnabled()
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the apply that the first owner signed').toContainText(
      'Apply pending · 1/2',
    )
    await expect(allowlist.panel).toContainText('Only one of the apply and the cancel can be executed.')
    await allowlist.closePanel()
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf), {
        message: 'The queue does not hold the cancel and the apply, each with one signature',
      })
      .toEqual([1, 1])
    const [firstNonce, secondNonce] = (await safeApiClient.getQueued(safe.address)).map(nonceOf)
    expect(secondNonce, 'The apply did not take the nonce of the queued cancel').toBe(firstNonce)

    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed apply as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await expect(
      allowlist.changeRow(safe.address, 'cancel-edit'),
      'The Policies page still lists the cancel whose nonce the apply took',
    ).toHaveCount(0, { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(nonceOf), {
        message: 'The queue still holds the cancel whose nonce the apply took',
      })
      .toEqual([])

    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard did not apply the edit' })
      .toBe(0)
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.ALWAYS)
    await registerAllowlist(safe, { allowlist: changed, roots: [{ root, readyAt, status: 'APPLIED' }] })
    await expect(allowlist.changeRows(safe.address), 'The Policies page still lists the applied edit').toHaveCount(0, {
      timeout: CGW_POLICY_CACHE_TIMEOUT_MS,
    })
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.openPanel(safe.address)
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(2)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(added))
  })

  test('should, when a requested edit expires while its cancel waits in the queue and the signers reject the cancel on chain, take the cancel out of the table and let the owners discard the edit', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    const queue = new TxQueuePage(safePage)
    const transactions = new WorkspaceTransactionsPage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the edit that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.cancelEditButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await allowlist.closePanel()

    const expiredReadyAt = await expireConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt: expiredReadyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as expired',
    ).toContainText('Expired', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(
      allowlist.changeRow(safe.address, 'cancel-edit'),
      'The expiry of the edit changed the status of its cancel',
    ).toContainText('Pending · 1/2')

    await allowlist.openPanel(safe.address)
    await expect(allowlist.queuedChangeNote).toContainText(
      'Execute, reject or delete the queued transaction of this allowlist first.',
    )
    await expect(allowlist.editButton, 'The panel offers an edit while the cancel is queued').toBeDisabled()
    await expect(allowlist.removeButton, 'The panel offers a removal while the cancel is queued').toBeDisabled()
    await allowlist.closePanel()

    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText(
      'A cancel of this change is still in the queue. Clean it up before you discard the change.',
    )
    await expect(
      allowlist.discardButton,
      'The panel lets the owners discard the edit while its cancel is queued',
    ).toBeDisabled()
    await allowlist.viewCancelButton.click()
    await expect(allowlist.panel).toContainText('The edit expired and can no longer be applied.')
    await allowlist.rejectTransactionButton.click()
    await expect(allowlist.panel, 'The reject flow does not open in place of the panel').toBeHidden()
    await expect(queue.replaceChoice).toBeVisible()
    await queue.rejectChoice.click()
    await review.sign()
    await expect(
      allowlist.panelStatus,
      'The panel of the cancel does not come back once the first owner signed the rejection',
    ).toContainText('Pending · 1/2')
    await allowlist.closePanel()
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf), {
        message: 'The queue does not hold the cancel and its rejection, each with one signature',
      })
      .toEqual([1, 1])
    const cancelNonce = await safeApiClient.getNonce(safe.address)
    expect(
      (await safeApiClient.getQueued(safe.address)).map(nonceOf),
      'The cancel and its rejection do not share the next nonce of the Safe',
    ).toEqual([cancelNonce, cancelNonce])

    await journey.connectAs('alice')
    await transactions.goto(workspaceId)
    await transactions.sign(transactions.rejectionRow(cancelNonce))
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(nonceOf), {
        message: 'The queue still holds the cancel whose nonce the rejection took',
      })
      .toEqual([])

    await policies.goto(workspaceId)
    await expect(
      allowlist.changeRow(safe.address, 'cancel-edit'),
      'The Policies page still lists the cancel that the signers rejected',
    ).toHaveCount(0, { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.changeRow(safe.address, 'edit')).toContainText('Expired')
    await allowlist.openPanel(safe.address)
    await expect(allowlist.editButton, 'The panel offers no edit after the cancel was rejected').toBeEnabled()
    await expect(allowlist.removeButton, 'The panel offers no removal after the cancel was rejected').toBeEnabled()
    await allowlist.closePanel()
    await allowlist.openPanel(safe.address, 'edit')
    await expect(
      allowlist.discardButton,
      'The panel does not let the owners discard the edit once its cancel left the queue',
    ).toBeEnabled()
    await allowlist.discardButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not switch to the rules in force once the edit is discarded',
    ).toContainText('Active', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(1)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(current))
    await allowlist.closePanel()
    await expect(allowlist.changeRows(safe.address), 'The Policies page still lists the discarded edit').toHaveCount(0)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    expect(
      await readConfigurationRequest(env, request),
      'The rejected cancel or the discard changed the request on the guard',
    ).toBe(expiredReadyAt)
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.NONE)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a requested edit expires while its cancel waits in the queue and the proposer of the cancel deletes it, take the cancel out of the table and let the owners discard the edit', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    const queue = new TxQueuePage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the edit that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.cancelEditButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await allowlist.closePanel()

    const expiredReadyAt = await expireConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt: expiredReadyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as expired',
    ).toContainText('Expired', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await allowlist.openPanel(safe.address, 'cancel-edit')
    await expect(allowlist.panel).toContainText('The edit expired and can no longer be applied.')
    await allowlist.rejectTransactionButton.click()
    await queue.deleteChoice.click()
    await queue.confirmDeleteButton.click()
    await expect(
      allowlist.panel,
      'The panel of the cancel does not say that its proposer deleted it once its row left the table',
    ).toContainText('The transaction was deleted.', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(nonceOf), {
        message: 'The queue still holds the deleted cancel',
      })
      .toEqual([])
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'cancel-edit'),
      'The Policies page still lists the deleted cancel',
    ).toHaveCount(0)

    await allowlist.openPanel(safe.address, 'edit')
    await expect(
      allowlist.discardButton,
      'The panel does not let the owners discard the edit once its cancel left the queue',
    ).toBeEnabled()
    await allowlist.discardButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not switch to the rules in force once the edit is discarded',
    ).toContainText('Active', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(1)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(current))
    await allowlist.closePanel()
    await expect(allowlist.changeRows(safe.address), 'The Policies page still lists the discarded edit').toHaveCount(0)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    expect(
      await readConfigurationRequest(env, request),
      'The deleted cancel or the discard changed the request on the guard',
    ).toBe(expiredReadyAt)
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.NONE)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a requested removal expires while its cancel waits in the queue and the proposer of the cancel deletes it, take the cancel out of the table and let the owners discard the removal', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient] }
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    const queue = new TxQueuePage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the removal that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the executed removal request as processing',
    ).toContainText('Processing')
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, removal)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: removal.root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'removal'),
      'The Policies page does not show the requested removal as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.cancelRemovalButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await allowlist.closePanel()

    const expiredReadyAt = await expireConfigurationRequest(env, removal)
    await registerAllowlist(safe, {
      allowlist: inForce,
      roots: [{ root: removal.root, readyAt: expiredReadyAt, status: 'PENDING' }],
    })
    await expect(
      allowlist.changeRow(safe.address, 'removal'),
      'The Policies page does not show the requested removal as expired',
    ).toContainText('Expired', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(
      allowlist.changeRow(safe.address, 'cancel-removal'),
      'The expiry of the removal changed the status of its cancel',
    ).toContainText('Pending · 1/2')

    await allowlist.openPanel(safe.address, 'removal')
    await expect(allowlist.panel).toContainText(
      'A cancel of this change is still in the queue. Clean it up before you discard the change.',
    )
    await expect(
      allowlist.discardButton,
      'The panel lets the owners discard the removal while its cancel is queued',
    ).toBeDisabled()
    await allowlist.viewCancelButton.click()
    await expect(allowlist.panel).toContainText('The removal expired and can no longer be applied.')
    await allowlist.rejectTransactionButton.click()
    await queue.deleteChoice.click()
    await queue.confirmDeleteButton.click()
    await expect(
      allowlist.panel,
      'The panel of the cancel does not say that its proposer deleted it once its row left the table',
    ).toContainText('The transaction was deleted.', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(nonceOf), {
        message: 'The queue still holds the deleted cancel',
      })
      .toEqual([])
    await allowlist.closePanel()
    await expect(
      allowlist.changeRow(safe.address, 'cancel-removal'),
      'The Policies page still lists the deleted cancel',
    ).toHaveCount(0)

    await allowlist.openPanel(safe.address, 'removal')
    await expect(
      allowlist.discardButton,
      'The panel does not let the owners discard the removal once its cancel left the queue',
    ).toBeEnabled()
    await allowlist.discardButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not switch to the rules in force once the removal is discarded',
    ).toContainText('Active', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(recipient))
    await expect(allowlist.removeButton, 'The panel does not offer a new removal').toBeEnabled()
    await allowlist.closePanel()
    await expect(allowlist.changeRows(safe.address), 'The Policies page still lists the discarded removal').toHaveCount(
      0,
    )
    await expect(allowlist.row(safe.address)).toContainText('Active')
    expect(
      await readConfigurationRequest(env, removal),
      'The deleted cancel or the discard changed the request on the guard',
    ).toBe(expiredReadyAt)
    expect(await readGuardSlots(env, safe.address)).toEqual({
      transactionGuard: POLICY_GUARD,
      moduleGuard: POLICY_GUARD,
    })
    expect(await readUsdcPermission(env, safe.address, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a transfer with a lower nonce is in the queue, keep the fully signed cancel of an edit from being executed until the transfer is executed', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    const current = journey.newAddress()
    const added = journey.newAddress()
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const queue = new TxQueuePage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.reviewTransactionButton.click()
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    const transferNonce = await safeApiClient.getNonce(safe.address)
    await seedSignedTokenTransfer(journey, safe, {
      nonce: transferNonce,
      token: SEPOLIA_USDC.address,
      recipient: current,
      amount: USDC_TRANSFER,
    })

    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.cancelEditButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await allowlist.closePanel()
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(nonceOf), {
        message: 'The cancel is not in the queue behind the transfer',
      })
      .toEqual([transferNonce, transferNonce + 1])
    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'cancel-edit')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the cancel with all its signatures as ready to execute',
    ).toContainText('Ready to execute', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.panel).toContainText('First execute the transactions with a lower nonce')
    await expect(allowlist.reviewTransactionButton).toBeDisabled()
    await allowlist.closePanel()
    await expect(allowlist.changeRow(safe.address, 'cancel-edit')).toContainText('Ready to execute')
    expect(await readConfigurationRequest(env, request), 'The cancel ran before the transfer').toBe(readyAt)

    await allowlist.openPanel(safe.address, 'cancel-edit')
    await allowlist.queueLink.click()
    await queue.execute(transferNonce)
    await review.continueAndExecute()
    await expect
      .poll(() => safeApiClient.getNonce(safe.address), { message: 'CGW does not serve the nonce after the transfer' })
      .toBe(transferNonce + 1)
    expect(
      await tokenBalanceOf(env, { token: SEPOLIA_USDC.address, holder: current }),
      'The transfer with the lower nonce did not reach its recipient',
    ).toBe(USDC_TRANSFER)
    await review.finishButton.click()

    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address, 'cancel-edit')
    await expect(
      allowlist.reviewTransactionButton,
      'The panel still blocks the cancel after the transfer was executed',
    ).toBeEnabled({ timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed cancel as processing').toContainText(
      'Processing',
    )

    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard did not cancel the requested edit' })
      .toBe(0)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.NONE)
  })

  test('should, when a transfer with a lower nonce is in the queue, keep the fully signed cancel of a removal from being executed until the transfer is executed', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    const current = journey.newAddress()
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = removalRootOf(safe.address, inForce)
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const queue = new TxQueuePage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.sign()
    await allowlist.closePanel()
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.reviewTransactionButton.click()
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRow(safe.address, 'removal'),
      'The Policies page does not show the requested removal as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    const transferNonce = await safeApiClient.getNonce(safe.address)
    await seedSignedTokenTransfer(journey, safe, {
      nonce: transferNonce,
      token: SEPOLIA_USDC.address,
      recipient: current,
      amount: USDC_TRANSFER,
    })

    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.cancelRemovalButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the cancel that the first owner signed').toContainText(
      'Pending · 1/2',
    )
    await allowlist.closePanel()
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(nonceOf), {
        message: 'The cancel is not in the queue behind the transfer',
      })
      .toEqual([transferNonce, transferNonce + 1])
    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'cancel-removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.sign()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the cancel with all its signatures as ready to execute',
    ).toContainText('Ready to execute', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.panel).toContainText('First execute the transactions with a lower nonce')
    await expect(allowlist.reviewTransactionButton).toBeDisabled()
    await allowlist.closePanel()
    await expect(allowlist.changeRow(safe.address, 'cancel-removal')).toContainText('Ready to execute')
    expect(await readConfigurationRequest(env, request), 'The cancel ran before the transfer').toBe(readyAt)

    await allowlist.openPanel(safe.address, 'cancel-removal')
    await allowlist.queueLink.click()
    await queue.execute(transferNonce)
    await review.continueAndExecute()
    await expect
      .poll(() => safeApiClient.getNonce(safe.address), { message: 'CGW does not serve the nonce after the transfer' })
      .toBe(transferNonce + 1)
    expect(
      await tokenBalanceOf(env, { token: SEPOLIA_USDC.address, holder: current }),
      'The transfer with the lower nonce did not reach its recipient',
    ).toBe(USDC_TRANSFER)
    await review.finishButton.click()

    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address, 'cancel-removal')
    await expect(
      allowlist.reviewTransactionButton,
      'The panel still blocks the cancel after the transfer was executed',
    ).toBeEnabled({ timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed cancel as processing').toContainText(
      'Processing',
    )

    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard did not cancel the requested removal' })
      .toBe(0)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
    expect(await readGuardSlots(env, safe.address)).toEqual({
      transactionGuard: POLICY_GUARD,
      moduleGuard: POLICY_GUARD,
    })
  })

  test('should, when the same edit is requested again after its cancel was executed, show it as a new request and apply it after the delay', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
    const current = journey.newAddress()
    const added = journey.newAddress()
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const changed = { token: SEPOLIA_USDC.address, recipients: [current, added] }
    await seedAllowlist(journey, safe, inForce)
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()
    await allowlist.closePanel()
    const cancelledReadyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, {
      allowlist: inForce,
      roots: [{ root, readyAt: cancelledReadyAt, status: 'PENDING' }],
    })
    await expect(
      allowlist.changeRow(safe.address, 'edit'),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address, 'edit')
    await allowlist.cancelEditButton.click()
    await expect(allowlist.setupCalls).toHaveText(CANCEL_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()
    await allowlist.closePanel()
    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard did not cancel the requested edit' })
      .toBe(0)
    await registerAllowlist(safe, {
      allowlist: inForce,
      roots: [{ root, readyAt: cancelledReadyAt, status: 'INVALIDATED' }],
    })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page still lists the cancelled edit or its cancel',
    ).toHaveCount(0, { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })

    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()
    await allowlist.closePanel()
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the edit that was requested again as one new request in delay',
    ).toHaveText([/In delay/], { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.cancelEditButton, 'The panel does not offer to cancel the new request').toBeVisible()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)

    await skipDelayUntil(env, safePage, request, readyAt)
    await allowlist.closePanel()
    await allowlist.openPanel(safe.address, 'edit')
    await expect(
      allowlist.reviewTransactionButton,
      'The panel does not offer the apply of the edit that was requested again',
    ).toBeEnabled()
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()
    await allowlist.openPanel(safe.address, 'edit')

    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard did not apply the edit' })
      .toBe(0)
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.ALWAYS)
    await registerAllowlist(safe, { allowlist: changed, roots: [{ root, readyAt, status: 'APPLIED' }] })
    await expect(allowlist.panelStatus, 'The panel does not show the applied allowlist as active').toContainText(
      'Active',
      { timeout: CGW_POLICY_CACHE_TIMEOUT_MS },
    )
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(2)
    await allowlist.closePanel()
    await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
  })
})
