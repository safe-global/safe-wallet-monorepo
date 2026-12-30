import { Wallet, ZeroAddress, parseEther, parseUnits } from 'ethers'
import { waitForReadyAt } from '../../src/api/pending-policies'
import { confirmationsOf, nonceOf } from '../../src/api/transaction-items'
import { balanceOf, tokenBalanceOf } from '../../src/chain/balances'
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
import { HomePage } from '../../src/pages/home.page'
import { PoliciesPage } from '../../src/pages/policies.page'
import { RecipientAllowlistPage } from '../../src/pages/recipient-allowlist.page'
import { SafeShieldPage } from '../../src/pages/safe-shield.page'
import { SendTokensPage } from '../../src/pages/send-tokens.page'
import { TxQueuePage } from '../../src/pages/tx-queue.page'
import { TxReviewPage } from '../../src/pages/tx-review.page'
import {
  POLICY_GUARD,
  POLICY_SAFE_USDC_BALANCE,
  changeRootOf,
  registerAllowlist,
  registerAppliedRemoval,
  removalRootOf,
  seedAllowlist,
  seedPolicySafe,
  seedQueuedApply,
} from '../../src/seed/policy-guard'
import { seedQueuedTransfer } from '../../src/seed/safe'
import { short } from '../../environment/scenarios/chain.mjs'
import { SEPOLIA_USDC } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const SAFE_NAME = 'Treasury'
const USDC_TRANSFER = '1'
const ETH_TRANSFER = '0.001'
const CGW_POLICY_CACHE_TIMEOUT_MS = 90_000
const FIRST_SETUP_CALLS = [/configureImmediately/, /setGuard/, /setModuleGuard/, /setFallbackHandler/]
const REQUEST_CALLS = [/requestConfiguration/]
const APPLY_CALLS = [/applyConfiguration/]
const REMOVE_GUARD_CALLS = [/setGuard/, /setModuleGuard/, /setFallbackHandler/]
// A removal takes the token off, then allows setGuard, setModuleGuard and setFallbackHandler
const REMOVAL_RULES = [
  /Removed/,
  /Change guard.*Allowed, so the guard can be taken off/,
  /Change module guard.*Allowed, so the guard can be taken off/,
  /Change fallback handler.*Allowed, so the guard can be taken off/,
]

test.describe('Recipient allowlist policy', { tag: '@e2e' }, () => {
  test('should enforce the allowlist on the Safe when an owner sets it up', async ({ safePage, journey }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.startFromCatalogue()
    await allowlist.selectSafe(SAFE_NAME)
    await allowlist.pickToken(SEPOLIA_USDC.symbol)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, recipient)
    await allowlist.nextButton.click()

    await expect(allowlist.setupCalls).toHaveText(FIRST_SETUP_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed setup as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed setup as processing',
    ).toContainText('Processing')

    await expect
      .poll(() => readGuardSlots(env, safe.address))
      .toEqual({ transactionGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD })
    expect(await readUsdcPermission(env, safe.address, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)

    await registerAllowlist(safe, { allowlist: { token: SEPOLIA_USDC.address, recipients: [recipient] } })
    await expect(allowlist.row(safe.address), 'The Policies page does not show the allowlist as active').toContainText(
      'Active',
      { timeout: CGW_POLICY_CACHE_TIMEOUT_MS },
    )
    await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
    await allowlist.openPanel(safe.address)
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(1)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(recipient))
    await expect(allowlist.panel.getByRole('button', { name: 'Remove' })).toBeEnabled()
  })

  test('should enforce the allowlist on a 2-of-3 Safe when one owner sets it up and a second owner confirms it', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const safe = await seedPolicySafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2 })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.startFromCatalogue()
    await allowlist.selectSafe(SAFE_NAME)
    await allowlist.pickToken(SEPOLIA_USDC.symbol)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, recipient)
    await allowlist.nextButton.click()

    await expect(allowlist.setupCalls).toHaveText(FIRST_SETUP_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the setup that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not list the setup that the first owner signed',
    ).toContainText('Pending · 1/2')
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'setup')
    await expect(allowlist.panel).toContainText('1 of 2 signatures')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(FIRST_SETUP_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed setup as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed setup as processing',
    ).toContainText('Processing')

    await expect
      .poll(() => readGuardSlots(env, safe.address))
      .toEqual({ transactionGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD })
    expect(await readUsdcPermission(env, safe.address, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)

    await registerAllowlist(safe, { allowlist: { token: SEPOLIA_USDC.address, recipients: [recipient] } })
    await expect(allowlist.row(safe.address), 'The Policies page does not show the allowlist as active').toContainText(
      'Active',
      { timeout: CGW_POLICY_CACHE_TIMEOUT_MS },
    )
    await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
    await allowlist.openPanel(safe.address)
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(1)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(recipient))
    await expect(allowlist.panel.getByRole('button', { name: 'Remove' })).toBeEnabled()
  })

  test('should apply a changed allowlist after the delay when an owner requests and then applies it', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const changed = { token: SEPOLIA_USDC.address, recipients: [current, added] }
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
    await seedAllowlist(journey, safe, inForce)
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })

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
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed request as processing',
    ).toContainText('Processing')

    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: request.root, readyAt, status: 'PENDING' }] })

    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.disabledPanelAction).toBeVisible()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)

    await skipDelayUntil(env, safePage, request, readyAt)
    await allowlist.closePanel()
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.reviewTransactionButton).toBeEnabled()
    await expect(allowlist.disabledPanelAction).toHaveCount(0)

    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    // CGW's clock is behind the mined block, so it never lists this fully signed apply as queued
    await review.signAndExecute()
    await review.finishButton.click()
    await allowlist.openPanel(safe.address, 'edit')

    await expect.poll(() => readConfigurationRequest(env, request)).toBe(0)
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.ALWAYS)

    await registerAllowlist(safe, { allowlist: changed, roots: [{ root: request.root, readyAt, status: 'APPLIED' }] })
    await expect(allowlist.panelStatus, 'The panel does not show the applied allowlist as active').toContainText(
      'Active',
      { timeout: CGW_POLICY_CACHE_TIMEOUT_MS },
    )
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(2)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(added))
    await allowlist.closePanel()
    await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
    await expect(allowlist.row(safe.address)).toContainText('Active')
  })

  test('should apply a changed allowlist after the delay when two owners of a 2-of-3 Safe sign the request and the apply', async ({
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
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the edit that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not list the edit that the first owner signed',
    ).toContainText('Pending · 1/2')
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('1 of 2 signatures')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed request as processing',
    ).toContainText('Processing')

    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }
    const readyAt = await waitForConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: request.root, readyAt, status: 'PENDING' }] })

    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.disabledPanelAction).toBeVisible()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)

    const passedReadyAt = await skipDelayUntil(env, safePage, request, readyAt)
    // CGW lists a fully signed apply as queued only once its own clock has passed the ready time
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt: passedReadyAt, status: 'PENDING' }] })
    await waitForReadyAt(workspace, safe, passedReadyAt)
    await allowlist.closePanel()
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.reviewTransactionButton).toBeEnabled()
    await expect(allowlist.disabledPanelAction).toHaveCount(0)

    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the apply that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('1 of 2 signatures')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules.first()).toBeVisible()
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed apply as processing').toContainText(
      'Processing',
    )

    await expect.poll(() => readConfigurationRequest(env, request)).toBe(0)
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.ALWAYS)

    await registerAllowlist(safe, { allowlist: changed, roots: [{ root: request.root, readyAt, status: 'APPLIED' }] })
    await expect(allowlist.panelStatus, 'The panel does not show the applied allowlist as active').toContainText(
      'Active',
      { timeout: CGW_POLICY_CACHE_TIMEOUT_MS },
    )
    await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(2)
    await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(added))
    await allowlist.closePanel()
    await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
    await expect(allowlist.row(safe.address)).toContainText('Active')
  })

  test('should, when the allowlist is active, move a token to a listed recipient and refuse to move it to another recipient', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const allowed = journey.newAddress()
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
    await seedAllowlist(journey, safe, { token: SEPOLIA_USDC.address, recipients: [allowed] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const notListed = journey.newAddress()
    const sent = parseUnits(USDC_TRANSFER, SEPOLIA_USDC.decimals)

    const sendTokens = new SendTokensPage(safePage)
    const review = new TxReviewPage(safePage)
    const safeShield = new SafeShieldPage(safePage)
    await new HomePage(safePage).goto(safe.prefixedAddress, workspaceId)
    await sendTokens.open()
    await sendTokens.selectToken(SEPOLIA_USDC.symbol)
    await sendTokens.fillTransfer({ recipient: allowed, amount: USDC_TRANSFER })
    await sendTokens.nextButton.click()
    await expect(safeShield.recipientOnAllowlist).toBeVisible()
    await review.signAndExecute()
    // On a fork whose clock is ahead, the app can miss that the Safe transaction of a token transfer is indexed
    await expect
      .poll(() => safeApiClient.getNonce(safe.address), { message: 'CGW does not serve the nonce after the transfer' })
      .toBe(2)

    expect(
      await tokenBalanceOf(env, { token: SEPOLIA_USDC.address, holder: allowed }),
      'The listed recipient did not get the transfer',
    ).toBe(sent)

    await review.finishButton.click()
    await sendTokens.open()
    await sendTokens.selectToken(SEPOLIA_USDC.symbol)
    await sendTokens.fillTransfer({ recipient: notListed, amount: USDC_TRANSFER })
    await sendTokens.nextButton.click()
    await expect(safeShield.recipientNotOnAllowlist).toBeVisible()
    await review.sign()
    await expect(review.errors.filter({ hasText: 'This transaction will most likely fail' })).toBeVisible()
    await review.execute()

    await expect(review.errors.filter({ hasText: 'Could not submit the transaction' })).toBeVisible()
    expect(
      await tokenBalanceOf(env, { token: SEPOLIA_USDC.address, holder: notListed }),
      'The guard let the transfer reach a recipient that is not listed',
    ).toBe(0n)
    expect(
      await tokenBalanceOf(env, { token: SEPOLIA_USDC.address, holder: safe.address }),
      'The Safe did not keep the tokens of the refused transfer',
    ).toBe(POLICY_SAFE_USDC_BALANCE - sent)
  })

  test('should, when an owner requests the removal, applies it after the delay and removes the guard, leave the Safe without a guard and the Workspace without a policy', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient] }
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
    await seedAllowlist(journey, safe, inForce)
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the executed removal request as processing',
    ).toContainText('Processing')
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed removal request as processing',
    ).toContainText('Processing')
    await allowlist.openPanel(safe.address)
    await expect(
      allowlist.disabledPanelAction,
      'The panel of the rules in force still offers changes while their removal is processed',
    ).toBeVisible()
    await allowlist.closePanel()

    const readyAt = await waitForConfigurationRequest(env, removal)

    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: removal.root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested removal as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address, 'removal')
    await expect(allowlist.disabledPanelAction).toBeVisible()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)

    await skipDelayUntil(env, safePage, removal, readyAt)
    await allowlist.closePanel()
    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    await allowlist.showRules()
    await expect(allowlist.rules).toHaveText(REMOVAL_RULES)
    // Rests on the rules, so that the video shows what the owner signs
    await allowlist.rules.first().hover()
    await allowlist.rules.last().hover()
    // CGW's clock is behind the mined block, so it never lists this fully signed apply as queued
    await review.signAndExecute()
    await review.finishButton.click()
    await allowlist.openPanel(safe.address, 'removal')

    await expect
      .poll(() => readConfigurationRequest(env, removal), { message: 'The guard did not apply the removal' })
      .toBe(0)
    expect(await readUsdcPermission(env, safe.address, recipient)).toBe(RECIPIENT_PERMISSION.NONE)

    await registerAppliedRemoval(safe, { roots: [{ root: removal.root, readyAt, status: 'APPLIED' }] })
    await expect(
      allowlist.removeGuardButton,
      'The panel does not offer to remove the guard after the removal was applied',
    ).toBeEnabled({ timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.panel).toContainText("this Safe account can't send anything")

    await allowlist.removeGuardButton.click()
    await expect(allowlist.setupCalls).toHaveText(REMOVE_GUARD_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()

    await expect
      .poll(() => readGuardSlots(env, safe.address), { message: 'The Safe still has the guard' })
      .toEqual({ transactionGuard: ZeroAddress, moduleGuard: ZeroAddress })

    // The rules that the removal leaves stay on the guard, so the indexer still reports them
    await expect(
      allowlist.setPolicyButton,
      'The Policies page does not go back to the catalogue after the guard was removed',
    ).toBeVisible({ timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
  })

  test('should, when a requested edit is not applied before it expires, show it as expired and keep the rules in force', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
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
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
      'Processing',
    )
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed request as processing',
    ).toContainText('Processing')
    await waitForConfigurationRequest(env, request)

    const readyAt = await expireConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })

    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested edit as expired',
    ).toContainText('Expired', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('Your changes expired')
    await expect(allowlist.panel).toContainText('The current rules stay in place.')
    await expect(allowlist.discardButton).toBeEnabled()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)
    expect(await readUsdcPermission(env, safe.address, added)).toBe(RECIPIENT_PERMISSION.NONE)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a requested edit expires with its apply still queued, disable Edit and Remove until the owner rejects the apply', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const current = Wallet.createRandom().address
    const added = { token: SEPOLIA_USDC.address, recipients: [Wallet.createRandom().address] }
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current] }
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
    await seedAllowlist(journey, safe, inForce)
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const root = changeRootOf(added)
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    const queue = new TxQueuePage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await expect(allowlist.removeButton).toBeEnabled()
    await allowlist.editButton.click()
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added.recipients[0])
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()
    await allowlist.closePanel()
    await waitForConfigurationRequest(env, request)
    const apply = await seedQueuedApply(safe, added)
    const readyAt = await expireConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root, readyAt, status: 'PENDING' }] })

    // Only the page that sent the request polls until CGW serves it, so it isn't reloaded here
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested edit as expired',
    ).toContainText('Expired', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address)
    await expect(allowlist.queuedChangeNote).toContainText(
      'Reject or delete the queued transaction of this allowlist first.',
    )
    await expect(allowlist.editButton, 'The panel offers an edit while the expired apply is queued').toBeDisabled()
    await expect(allowlist.removeButton, 'The panel offers a removal while the expired apply is queued').toBeDisabled()

    await allowlist.queuedTransactionLink.click()
    await expect(safePage, 'The link does not open the page of the queued apply').toHaveURL(
      new RegExp(`/transactions/tx.*${apply.safeTxHash}`),
    )
    await queue.reject()
    await review.continueButton.click()
    // Until the app has the Safe's new nonce, signing only queues the rejection and closes the review
    await expect(review.lastSignatureNotice).toBeVisible()
    await review.signButton.click()
    await review.execute()
    await review.waitForExecution()
    await expect
      .poll(() => safeApiClient.getQueued(safe.address), { message: 'The queue still holds the rejected apply' })
      .toEqual([])

    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await expect(allowlist.editButton, 'The panel offers no edit after the apply was rejected').toBeEnabled()
    await expect(allowlist.removeButton, 'The panel offers no removal after the apply was rejected').toBeEnabled()
    await expect(allowlist.queuedChangeNote).toHaveCount(0)
    expect(await readUsdcPermission(env, safe.address, added.recipients[0])).toBe(RECIPIENT_PERMISSION.NONE)
    expect(await readUsdcPermission(env, safe.address, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a requested removal is not applied before it expires, show it as expired and keep the allowlist active', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient] }
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
    await seedAllowlist(journey, safe, inForce)
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(
      allowlist.panelStatus,
      'The panel does not show the executed removal request as processing',
    ).toContainText('Processing')
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed removal request as processing',
    ).toContainText('Processing')
    await allowlist.openPanel(safe.address)
    await expect(
      allowlist.disabledPanelAction,
      'The panel of the rules in force still offers changes while their removal is processed',
    ).toBeVisible()
    await allowlist.closePanel()
    await waitForConfigurationRequest(env, removal)

    const readyAt = await expireConfigurationRequest(env, removal)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: removal.root, readyAt, status: 'PENDING' }] })

    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested removal as expired',
    ).toContainText('Expired', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address, 'removal')
    await expect(allowlist.panel).toContainText('Your removal expired')
    await expect(allowlist.panel).toContainText('so the allowlist stays active.')
    await expect(allowlist.discardButton).toBeEnabled()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)
    expect(await readGuardSlots(env, safe.address)).toEqual({
      transactionGuard: POLICY_GUARD,
      moduleGuard: POLICY_GUARD,
    })
    expect(await readUsdcPermission(env, safe.address, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a transfer with a lower nonce is in the queue, keep the fully signed setup from being executed until the transfer is executed', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const safe = await seedPolicySafe(journey, { owners: ['alice'], threshold: 1 })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const payee = journey.newAddress()
    await seedQueuedTransfer(safe, { nonce: 0, recipient: payee, amount: ETH_TRANSFER })

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const queue = new TxQueuePage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.startFromCatalogue()
    await allowlist.selectSafe(SAFE_NAME)
    await allowlist.pickToken(SEPOLIA_USDC.symbol)
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, recipient)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(FIRST_SETUP_CALLS)
    await review.sign()
    await expect(allowlist.panelStatus, 'The panel does not show the signed setup').toContainText('Ready to execute')
    await allowlist.closePanel()
    await expect(allowlist.changeRows(safe.address), 'The Policies page does not list the signed setup').toContainText(
      'Ready to execute',
    )
    await expect
      .poll(async () => (await safeApiClient.getQueued(safe.address)).map(nonceOf), {
        message: 'The setup is not in the queue behind the transfer',
      })
      .toEqual([0, 1])

    await allowlist.openPanel(safe.address, 'setup')
    await expect(allowlist.panel).toContainText('First execute the transactions with a lower nonce')
    await expect(allowlist.reviewTransactionButton).toBeDisabled()
    expect(await readGuardSlots(env, safe.address), 'The setup ran before the transfer').toEqual({
      transactionGuard: ZeroAddress,
      moduleGuard: ZeroAddress,
    })

    await allowlist.queueLink.click()
    await queue.execute(0)
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(queue.transactionWithNonce(1), 'The queue lost the setup').toBeVisible()
    await expect(queue.transactionWithNonce(0), 'The queue still lists the executed transfer').toHaveCount(0)
    await expect.poll(() => safeApiClient.getNonce(safe.address)).toBe(1)
    expect(await balanceOf(env, payee), 'The transfer with the lower nonce did not reach its recipient').toBe(
      parseEther(ETH_TRANSFER),
    )

    await safePage.goBack()
    await allowlist.openPanel(safe.address, 'setup')
    await expect(
      allowlist.reviewTransactionButton,
      'The panel still blocks the setup after the transfer was executed',
    ).toBeEnabled({ timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.reviewTransactionButton.click()
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed setup as processing').toContainText(
      'Processing',
    )

    await expect
      .poll(() => readGuardSlots(env, safe.address), { message: 'The setup did not install the guard' })
      .toEqual({ transactionGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD })
    expect(await readUsdcPermission(env, safe.address, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })
})
