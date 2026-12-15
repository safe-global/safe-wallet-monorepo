import { Wallet, ZeroAddress, parseEther, parseUnits } from 'ethers'
import { confirmationsOf, nonceOf } from '../../src/api/transaction-items'
import { balanceOf, tokenBalanceOf } from '../../src/chain/balances'
import {
  RECIPIENT_PERMISSION,
  expireConfigurationRequest,
  mineBlockAt,
  readConfigurationRequest,
  readGuardSlots,
  readRecipientPermission,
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
  ERC20_TRANSFER_POLICY,
  POLICY_GUARD,
  changeRootOf,
  installPolicyEngine,
  registerAllowlist,
  registerAppliedRemoval,
  removalRootOf,
  seedAllowlist,
} from '../../src/seed/policy-guard'
import { seedQueuedTransfer, seedSafe } from '../../src/seed/safe'
import { short } from '../../environment/scenarios/chain.mjs'
import { SEPOLIA_USDC, seedTokenBalance, waitForNativeBalance } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const SAFE_NAME = 'Treasury'
const USDC_BALANCE = '10'
const USDC_TRANSFER = '1'
const ETH_TRANSFER = '0.001'
const CGW_POLICY_CACHE_TIMEOUT_MS = 90_000

// The video marks each action and holds the test for `duration` before it, so that a person can follow it
test.use({
  video: {
    mode: 'on',
    size: { width: 1280, height: 720 },
    show: {
      actions: {
        duration: 800,
        position: 'bottom',
        style: {
          highlight: 'outline: 2px solid #1c7ed6; background: rgba(28, 126, 214, 0.15)',
          title: 'font-size: 16px',
        },
      },
    },
  },
})

test.describe('Recipient allowlist policy', { tag: '@e2e' }, () => {
  test('should enforce the allowlist on the Safe when an owner sets it up', async ({ safePage, journey }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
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

    await expect(allowlist.setupCalls).toHaveText([
      /configureImmediately/,
      /setGuard/,
      /setModuleGuard/,
      /setFallbackHandler/,
    ])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
    await review.signAndExecute()
    await review.finishButton.click()
    await allowlist.openPanel(safe.address, 'setup')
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
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient,
      }),
    ).toBe(RECIPIENT_PERMISSION.ALWAYS)

    await safePage.reload()
    await expect(
      allowlist.changeRows(safe.address),
      'The executed setup is gone from the Policies page after a reload',
    ).toContainText('Processing')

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
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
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

    await expect(allowlist.setupCalls).toHaveText([
      /configureImmediately/,
      /setGuard/,
      /setModuleGuard/,
      /setFallbackHandler/,
    ])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
    await review.sign()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not list the setup that the first owner signed',
    ).toContainText('Pending · 1/2')
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'setup')
    await expect(allowlist.panel).toContainText('1 of 2 signatures')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText([
      /configureImmediately/,
      /setGuard/,
      /setModuleGuard/,
      /setFallbackHandler/,
    ])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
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
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient,
      }),
    ).toBe(RECIPIENT_PERMISSION.ALWAYS)

    await safePage.reload()
    await expect(
      allowlist.changeRows(safe.address),
      'The executed setup is gone from the Policies page after a reload',
    ).toContainText('Processing')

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
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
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
    await expect(allowlist.setupCalls).toHaveText([/requestConfiguration/])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed request as processing',
    ).toContainText('Processing')

    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }
    await expect.poll(() => readConfigurationRequest(env, request)).toBeGreaterThan(0)
    const readyAt = await readConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: request.root, readyAt, status: 'PENDING' }] })

    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.disabledPanelAction).toBeVisible()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)

    await mineBlockAt(env, readyAt)
    await safePage.clock.setSystemTime(new Date((readyAt + 1) * 1000))
    await allowlist.closePanel()
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.reviewTransactionButton).toBeEnabled()
    await expect(allowlist.disabledPanelAction).toHaveCount(0)

    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText([/applyConfiguration/])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
    // CGW's clock is behind the mined block, so it never lists this fully signed apply as queued
    await review.signAndExecute()
    await review.finishButton.click()

    await expect.poll(() => readConfigurationRequest(env, request)).toBe(0)
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient: added,
      }),
    ).toBe(RECIPIENT_PERMISSION.ALWAYS)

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
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice', 'bob', 'carol'], threshold: 2, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
    await seedAllowlist(journey, safe, inForce, { cosigners: ['bob'] })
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
    await expect(allowlist.setupCalls).toHaveText([/requestConfiguration/])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
    await review.sign()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not list the edit that the first owner signed',
    ).toContainText('Pending · 1/2')
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('1 of 2 signatures')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText([/requestConfiguration/])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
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
    await expect.poll(() => readConfigurationRequest(env, request)).toBeGreaterThan(0)
    const readyAt = await readConfigurationRequest(env, request)
    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: request.root, readyAt, status: 'PENDING' }] })

    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested edit as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await journey.connectAs('alice')
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.disabledPanelAction).toBeVisible()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)

    await mineBlockAt(env, readyAt)
    await safePage.clock.setSystemTime(new Date((readyAt + 1) * 1000))
    await allowlist.closePanel()
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.reviewTransactionButton).toBeEnabled()
    await expect(allowlist.disabledPanelAction).toHaveCount(0)

    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText([/applyConfiguration/])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
    await review.sign()
    await expect(allowlist.panel, 'The panel does not show the apply that the first owner signed').toContainText(
      '1 of 2 signatures',
    )
    await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
    await journey.connectAs('bob')
    await allowlist.openPanel(safe.address, 'edit')
    await expect(allowlist.panel).toContainText('1 of 2 signatures')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText([/applyConfiguration/])
    await allowlist.setupCalls.first().click()
    await expect(allowlist.rules.first()).toContainText('Rule 1 of')
    await review.continueAndExecute()
    await review.waitForExecution()
    await review.finishButton.click()
    await expect(allowlist.panelStatus, 'The panel does not show the executed apply as processing').toContainText(
      'Processing',
    )

    await expect.poll(() => readConfigurationRequest(env, request)).toBe(0)
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient: added,
      }),
    ).toBe(RECIPIENT_PERMISSION.ALWAYS)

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
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
    await seedAllowlist(journey, safe, { token: SEPOLIA_USDC.address, recipients: [allowed] })
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const notListed = journey.newAddress()
    const seeded = parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals)
    const sent = parseUnits(USDC_TRANSFER, SEPOLIA_USDC.decimals)

    const sendTokens = new SendTokensPage(safePage)
    const review = new TxReviewPage(safePage)
    const safeShield = new SafeShieldPage(safePage)
    await new HomePage(safePage).goto(safe.prefixedAddress, workspaceId)
    await sendTokens.open()
    await sendTokens.selectToken(SEPOLIA_USDC.symbol)
    await sendTokens.fillTransfer({ recipient: allowed, amount: USDC_TRANSFER })
    await sendTokens.nextButton.click()
    await expect(safeShield.policyPass).toBeVisible()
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
    await expect(safeShield.policyRefusal).toBeVisible()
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
    ).toBe(seeded - sent)
  })

  test('should, when an owner requests the removal, applies it after the delay and removes the guard, leave the Safe without a guard and the Workspace without a policy', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient] }
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
    await seedAllowlist(journey, safe, inForce)
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText([/requestConfiguration/])
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(
      allowlist.disabledPanelAction,
      'The panel of the rules in force still offers changes while their removal is processed',
    ).toBeVisible()
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed removal request as processing',
    ).toContainText('Processing')

    await expect
      .poll(() => readConfigurationRequest(env, removal), { message: 'The guard holds no request of the removal' })
      .toBeGreaterThan(0)
    const readyAt = await readConfigurationRequest(env, removal)

    await registerAllowlist(safe, { allowlist: inForce, roots: [{ root: removal.root, readyAt, status: 'PENDING' }] })
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the requested removal as in delay',
    ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await allowlist.openPanel(safe.address, 'removal')
    await expect(allowlist.disabledPanelAction).toBeVisible()
    await expect(allowlist.reviewTransactionButton).toHaveCount(0)

    await mineBlockAt(env, readyAt)
    await safePage.clock.setSystemTime(new Date((readyAt + 1) * 1000))
    await allowlist.closePanel()
    await allowlist.openPanel(safe.address, 'removal')
    await allowlist.reviewTransactionButton.click()
    await expect(allowlist.setupCalls).toHaveText([/applyConfiguration/])
    await allowlist.setupCalls.first().click()
    // A removal revokes and deletes the token rule, then allows setGuard, setModuleGuard and setFallbackHandler
    await expect(allowlist.rules).toHaveText([
      /Rule 1 of 5.*Token withdraw allowlist.*Removed recipients/,
      /Rule 2 of 5.*None, the rule is deleted/,
      /Rule 3 of 5.*Always allowed.*0xe19a9dd9/,
      /Rule 4 of 5.*Always allowed.*0xe068df37/,
      /Rule 5 of 5.*Always allowed.*0xf08a0323/,
    ])
    // Rests on the rules, so that the video shows what the owner signs
    await allowlist.rules.first().hover()
    await allowlist.rules.last().hover()
    // CGW's clock is behind the mined block, so it never lists this fully signed apply as queued
    await review.signAndExecute()
    await review.finishButton.click()

    await expect
      .poll(() => readConfigurationRequest(env, removal), { message: 'The guard did not apply the removal' })
      .toBe(0)
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient,
      }),
    ).toBe(RECIPIENT_PERMISSION.NONE)

    await registerAppliedRemoval(safe, { roots: [{ root: removal.root, readyAt, status: 'APPLIED' }] })
    await expect(
      allowlist.removeGuardButton,
      'The panel does not offer to remove the guard after the removal was applied',
    ).toBeEnabled({ timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
    await expect(allowlist.panel).toContainText("this Safe account can't send anything")

    await allowlist.removeGuardButton.click()
    await expect(allowlist.setupCalls).toHaveText([/setGuard/, /setModuleGuard/, /setFallbackHandler/])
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
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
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
    await expect(allowlist.setupCalls).toHaveText([/requestConfiguration/])
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed request as processing',
    ).toContainText('Processing')
    await expect
      .poll(() => readConfigurationRequest(env, request), { message: 'The guard holds no request of the edit' })
      .toBeGreaterThan(0)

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
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient: added,
      }),
    ).toBe(RECIPIENT_PERMISSION.NONE)
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient: current,
      }),
    ).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a requested removal is not applied before it expires, show it as expired and keep the allowlist active', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient] }
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
    await seedAllowlist(journey, safe, inForce)
    const { id: workspaceId } = await seedBusinessWorkspace(safePage, { [SAFE_NAME]: safe })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText([/requestConfiguration/])
    await review.signAndExecute()
    await review.finishButton.click()
    await expect(
      allowlist.disabledPanelAction,
      'The panel of the rules in force still offers changes while their removal is processed',
    ).toBeVisible()
    await allowlist.closePanel()
    await expect(
      allowlist.changeRows(safe.address),
      'The Policies page does not show the executed removal request as processing',
    ).toContainText('Processing')
    await expect
      .poll(() => readConfigurationRequest(env, removal), { message: 'The guard holds no request of the removal' })
      .toBeGreaterThan(0)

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
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient,
      }),
    ).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a transfer with a lower nonce is in the queue, keep the fully signed setup from being executed until the transfer is executed', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = Wallet.createRandom().address
    await installPolicyEngine(env)
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1, safeVersion: '1.5.0' })
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
    await waitForNativeBalance(safe)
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
    await expect(allowlist.setupCalls).toHaveText([
      /configureImmediately/,
      /setGuard/,
      /setModuleGuard/,
      /setFallbackHandler/,
    ])
    await review.sign()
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
    expect(
      await readRecipientPermission(env, {
        policy: ERC20_TRANSFER_POLICY,
        guard: POLICY_GUARD,
        safe: safe.address,
        token: SEPOLIA_USDC.address,
        recipient,
      }),
    ).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })
})
