import { type Page } from '@playwright/test'
import { Wallet, ZeroAddress, parseEther, parseUnits } from 'ethers'
import { confirmationsOf, nonceOf } from '../../src/api/transaction-items'
import type { SafeApiClient } from '../../src/api/safe-api-client'
import { balanceOf, tokenBalanceOf } from '../../src/chain/balances'
import {
  RECIPIENT_PERMISSION,
  expireConfigurationRequest,
  mineBlockAt,
  readConfigurationRequest,
  readGuardSlots,
  readRecipientPermission,
} from '../../src/chain/policy-guard'
import { test, expect, type Journey, type OwnerName } from '../../src/fixtures/journey.fixture'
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
  cleanupRootOf,
  installPolicyEngine,
  registerAllowlist,
  registerAppliedRemoval,
  registerRemovedGuard,
  removalRootOf,
  seedAllowlist,
} from '../../src/seed/policy-guard'
import { type SeededSafe, seedQueuedTransfer, seedSafe } from '../../src/seed/safe'
import { short } from '../../environment/scenarios/chain.mjs'
import { SEPOLIA_USDC, seedTokenBalance, waitForNativeBalance } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const SAFE_NAME = 'Treasury'
const USDC_BALANCE = '10'
const USDC_TRANSFER = '1'
const ETH_TRANSFER = '0.001'
const SINGLE_OWNER: OwnerSetup = { owners: ['alice'], threshold: 1 }
const TWO_OF_THREE: OwnerSetup = { owners: ['alice', 'bob', 'carol'], threshold: 2 }
const CGW_POLICY_CACHE_TIMEOUT_MS = 90_000

const SETUP_CALLS = [/configureImmediately/, /setGuard/, /setModuleGuard/, /setFallbackHandler/]
const REQUEST_CALLS = [/requestConfiguration/]
const APPLY_CALLS = [/applyConfiguration/]
const REMOVAL_REQUEST_CALLS = [/requestConfiguration/, /requestConfiguration/]
const REMOVE_GUARD_CALLS = [/setGuard/, /setModuleGuard/, /setFallbackHandler/, /applyConfiguration/]

type OwnerSetup = { owners: OwnerName[]; threshold: number }
type Recipient = { address: string }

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

const newRecipient = (): Recipient => ({ address: Wallet.createRandom().address })

async function seedAllowlistSafe(
  page: Page,
  journey: Journey,
  { owners, threshold }: OwnerSetup,
  { allowlisted }: { allowlisted?: Recipient[] } = {},
): Promise<{ safe: SeededSafe; workspaceId: string }> {
  await installPolicyEngine(journey.env)
  const safe = await seedSafe(journey, { owners, threshold, safeVersion: '1.5.0' })
  await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals) })
  await waitForNativeBalance(safe)
  if (allowlisted) {
    const allowlist = { token: SEPOLIA_USDC.address, recipients: allowlisted.map(({ address }) => address) }
    await seedAllowlist(journey, safe, allowlist, { cosigners: owners.slice(1, threshold) })
  }
  const { id } = await seedBusinessWorkspace(page, { [SAFE_NAME]: safe })
  return { safe, workspaceId: id }
}

async function allowUsdcRecipientsAndContinue(
  allowlist: RecipientAllowlistPage,
  recipients: Recipient[],
): Promise<void> {
  for (const { address } of recipients) await allowlist.addRecipient(SEPOLIA_USDC.symbol, address)
  await allowlist.nextButton.click()
}

const queuedConfirmations = async (safeApiClient: SafeApiClient, safe: SeededSafe) =>
  (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)

const permissionOf = (journey: Journey, safe: SeededSafe, recipient: Recipient) =>
  readRecipientPermission(journey.env, {
    policy: ERC20_TRANSFER_POLICY,
    guard: POLICY_GUARD,
    safe: safe.address,
    token: SEPOLIA_USDC.address,
    recipient: recipient.address,
  })

test.describe('Recipient allowlist policy', { tag: '@e2e' }, () => {
  for (const { setup, title } of [
    { setup: SINGLE_OWNER, title: 'should enforce the allowlist on the Safe when an owner sets it up' },
    {
      setup: TWO_OF_THREE,
      title: 'should enforce the allowlist on a 2-of-3 Safe when one owner sets it up and a second owner confirms it',
    },
  ]) {
    test(title, async ({ safePage, safeApiClient, journey }) => {
      test.slow()
      const recipient = newRecipient()
      const { safe, workspaceId } = await seedAllowlistSafe(safePage, journey, setup)

      const policies = new PoliciesPage(safePage)
      const allowlist = new RecipientAllowlistPage(safePage)
      const review = new TxReviewPage(safePage)
      await policies.goto(workspaceId)
      await allowlist.startFromCatalogue()
      await allowlist.selectSafe(SAFE_NAME)
      await allowlist.pickToken(SEPOLIA_USDC.symbol)
      await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
      await allowUsdcRecipientsAndContinue(allowlist, [recipient])

      await expect(allowlist.setupCalls).toHaveText(SETUP_CALLS)
      await allowlist.setupCalls.first().click()
      await expect(allowlist.rules.first()).toContainText('Rule 1 of')
      if (setup.threshold === 1) {
        await review.signAndExecute()
        await review.finishButton.click()
        await allowlist.openPanel(safe.address, 'setup')
      } else {
        await review.sign()
        await expect(
          allowlist.changeRows(safe.address),
          'The Policies page does not list the setup that the first owner signed',
        ).toContainText('Pending · 1/2')
        await expect.poll(() => queuedConfirmations(safeApiClient, safe)).toEqual([1])
        await journey.connectAs('bob')
        await allowlist.openPanel(safe.address, 'setup')
        await expect(allowlist.panel).toContainText('1 of 2 signatures')
        await allowlist.reviewTransactionButton.click()
        await expect(allowlist.setupCalls).toHaveText(SETUP_CALLS)
        await allowlist.setupCalls.first().click()
        await expect(allowlist.rules.first()).toContainText('Rule 1 of')
        await review.continueAndExecute()
        await review.waitForExecution()
        await review.finishButton.click()
      }
      await expect(allowlist.panelStatus, 'The panel does not show the executed setup as processing').toContainText(
        'Processing',
      )
      await allowlist.closePanel()
      await expect(
        allowlist.changeRows(safe.address),
        'The Policies page does not show the executed setup as processing',
      ).toContainText('Processing')

      await expect
        .poll(() => readGuardSlots(journey.env, safe.address))
        .toEqual({ transactionGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD })
      expect(await permissionOf(journey, safe, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)

      await safePage.reload()
      await expect(
        allowlist.changeRows(safe.address),
        'The executed setup is gone from the Policies page after a reload',
      ).toContainText('Processing')

      await registerAllowlist(safe, { allowlist: { token: SEPOLIA_USDC.address, recipients: [recipient.address] } })
      await expect(
        allowlist.row(safe.address),
        'The Policies page does not show the allowlist as active',
      ).toContainText('Active', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
      await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
      await allowlist.openPanel(safe.address)
      await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(1)
      await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(recipient.address))
      await expect(allowlist.panel.getByRole('button', { name: 'Remove' })).toBeEnabled()
    })
  }

  for (const { setup, title } of [
    {
      setup: SINGLE_OWNER,
      title: 'should apply a changed allowlist after the delay when an owner requests and then applies it',
    },
    {
      setup: TWO_OF_THREE,
      title:
        'should apply a changed allowlist after the delay when two owners of a 2-of-3 Safe sign the request and the apply',
    },
  ]) {
    test(title, async ({ safePage, safeApiClient, journey }) => {
      test.slow()
      const { env } = journey
      const current = newRecipient()
      const added = newRecipient()
      const changed = { token: SEPOLIA_USDC.address, recipients: [current.address, added.address] }
      const { safe, workspaceId } = await seedAllowlistSafe(safePage, journey, setup, { allowlisted: [current] })

      const policies = new PoliciesPage(safePage)
      const allowlist = new RecipientAllowlistPage(safePage)
      const review = new TxReviewPage(safePage)
      await policies.goto(workspaceId)
      await expect(allowlist.row(safe.address)).toContainText('Active')

      await allowlist.startFromAddPolicy()
      await allowlist.selectSafe(SAFE_NAME)
      await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
      await allowUsdcRecipientsAndContinue(allowlist, [added])
      await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
      await allowlist.setupCalls.first().click()
      await expect(allowlist.rules.first()).toContainText('Rule 1 of')
      if (setup.threshold === 1) {
        await review.signAndExecute()
        await review.finishButton.click()
      } else {
        await review.sign()
        await expect(
          allowlist.changeRows(safe.address),
          'The Policies page does not list the edit that the first owner signed',
        ).toContainText('Pending · 1/2')
        await expect.poll(() => queuedConfirmations(safeApiClient, safe)).toEqual([1])
        await journey.connectAs('bob')
        await allowlist.openPanel(safe.address, 'edit')
        await expect(allowlist.panel).toContainText('1 of 2 signatures')
        await allowlist.reviewTransactionButton.click()
        await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
        await allowlist.setupCalls.first().click()
        await expect(allowlist.rules.first()).toContainText('Rule 1 of')
        await review.continueAndExecute()
        await review.waitForExecution()
        await review.finishButton.click()
        await expect(allowlist.panelStatus, 'The panel does not show the executed request as processing').toContainText(
          'Processing',
        )
        await allowlist.closePanel()
      }
      await expect(
        allowlist.changeRows(safe.address),
        'The Policies page does not show the executed request as processing',
      ).toContainText('Processing')

      const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added.address] })
      const request = { guard: POLICY_GUARD, safe: safe.address, root }
      await expect.poll(() => readConfigurationRequest(env, request)).toBeGreaterThan(0)
      const readyAt = await readConfigurationRequest(env, request)
      await registerAllowlist(safe, {
        allowlist: { token: SEPOLIA_USDC.address, recipients: [current.address] },
        roots: [{ root: request.root, readyAt, status: 'PENDING' }],
      })

      await expect(
        allowlist.changeRows(safe.address),
        'The Policies page does not show the requested edit as in delay',
      ).toContainText('In delay', { timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
      if (setup.threshold > 1) await journey.connectAs('alice')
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
      await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
      await allowlist.setupCalls.first().click()
      await expect(allowlist.rules.first()).toContainText('Rule 1 of')
      if (setup.threshold === 1) {
        // CGW's clock is behind the mined block, so it never lists this fully signed apply as queued
        await review.signAndExecute()
        await review.finishButton.click()
      } else {
        await review.sign()
        await expect(allowlist.panel, 'The panel does not show the apply that the first owner signed').toContainText(
          '1 of 2 signatures',
        )
        await expect.poll(() => queuedConfirmations(safeApiClient, safe)).toEqual([1])
        await journey.connectAs('bob')
        await allowlist.openPanel(safe.address, 'edit')
        await expect(allowlist.panel).toContainText('1 of 2 signatures')
        await allowlist.reviewTransactionButton.click()
        await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
        await allowlist.setupCalls.first().click()
        await expect(allowlist.rules.first()).toContainText('Rule 1 of')
        await review.continueAndExecute()
        await review.waitForExecution()
        await review.finishButton.click()
        await expect(allowlist.panelStatus, 'The panel does not show the executed apply as processing').toContainText(
          'Processing',
        )
      }

      await expect.poll(() => readConfigurationRequest(env, request)).toBe(0)
      expect(await permissionOf(journey, safe, added)).toBe(RECIPIENT_PERMISSION.ALWAYS)

      await registerAllowlist(safe, { allowlist: changed, roots: [{ root: request.root, readyAt, status: 'APPLIED' }] })
      await expect(allowlist.panelStatus, 'The panel does not show the applied allowlist as active').toContainText(
        'Active',
        { timeout: CGW_POLICY_CACHE_TIMEOUT_MS },
      )
      await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(2)
      await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(added.address))
      await allowlist.closePanel()
      await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
      await expect(allowlist.row(safe.address)).toContainText('Active')
    })
  }

  test('should, when the owner goes back from a transfer the allowlist passes and picks a recipient it does not list, show the refusal in Safe Shield', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const allowed = { address: journey.newAddress() }
    const { safe, workspaceId } = await seedAllowlistSafe(safePage, journey, SINGLE_OWNER, { allowlisted: [allowed] })
    const notListed = journey.newAddress()

    const sendTokens = new SendTokensPage(safePage)
    const review = new TxReviewPage(safePage)
    const safeShield = new SafeShieldPage(safePage)
    await new HomePage(safePage).goto(safe.prefixedAddress, workspaceId)
    await sendTokens.open()
    await sendTokens.selectToken(SEPOLIA_USDC.symbol)
    await sendTokens.fillTransfer({ recipient: allowed.address, amount: USDC_TRANSFER })
    await sendTokens.nextButton.click()
    await expect(review.continueButton).toBeVisible()
    await expect(safeShield.policyPass).toBeVisible()

    await review.backButton.click()
    await sendTokens.fillRecipient(notListed)
    await expect(safeShield.policyRefusal).toBeVisible()
    await expect(safeShield.policyPass).toHaveCount(0)

    await sendTokens.nextButton.click()
    await expect(review.continueButton).toBeVisible()
    await expect(safeShield.policyRefusal).toBeVisible()
    await expect(safeShield.policyPass).toHaveCount(0)
  })

  test('should, when the allowlist is active, move a token to a listed recipient and refuse to move it to another recipient', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const allowed = { address: journey.newAddress() }
    const { safe, workspaceId } = await seedAllowlistSafe(safePage, journey, SINGLE_OWNER, { allowlisted: [allowed] })
    const notListed = journey.newAddress()
    const seeded = parseUnits(USDC_BALANCE, SEPOLIA_USDC.decimals)
    const sent = parseUnits(USDC_TRANSFER, SEPOLIA_USDC.decimals)

    const sendTokens = new SendTokensPage(safePage)
    const review = new TxReviewPage(safePage)
    const safeShield = new SafeShieldPage(safePage)
    await new HomePage(safePage).goto(safe.prefixedAddress, workspaceId)
    await sendTokens.open()
    await sendTokens.selectToken(SEPOLIA_USDC.symbol)
    await sendTokens.fillTransfer({ recipient: allowed.address, amount: USDC_TRANSFER })
    await sendTokens.nextButton.click()
    await expect(safeShield.policyPass).toBeVisible()
    await review.signAndExecute()
    // On a fork whose clock is ahead, the app can miss that the Safe transaction of a token transfer is indexed
    await expect
      .poll(() => safeApiClient.getNonce(safe.address), { message: 'CGW does not serve the nonce after the transfer' })
      .toBe(2)

    expect(
      await tokenBalanceOf(env, { token: SEPOLIA_USDC.address, holder: allowed.address }),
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
    const recipient = newRecipient()
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient.address] }
    const { safe, workspaceId } = await seedAllowlistSafe(safePage, journey, SINGLE_OWNER, { allowlisted: [recipient] })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }
    const cleanup = { guard: POLICY_GUARD, safe: safe.address, root: cleanupRootOf(safe.address) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText(REMOVAL_REQUEST_CALLS)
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
    expect(await readConfigurationRequest(env, cleanup), 'The guard holds no request of the clean-up').toBe(readyAt)

    await registerAllowlist(safe, {
      allowlist: inForce,
      roots: [
        { root: removal.root, readyAt, status: 'PENDING' },
        { root: cleanup.root, readyAt, status: 'PENDING' },
      ],
    })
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
    await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
    // CGW's clock is behind the mined block, so it never lists this fully signed apply as queued
    await review.signAndExecute()
    await review.finishButton.click()

    await expect
      .poll(() => readConfigurationRequest(env, removal), { message: 'The guard did not apply the removal' })
      .toBe(0)
    expect(await permissionOf(journey, safe, recipient)).toBe(RECIPIENT_PERMISSION.NONE)

    await registerAppliedRemoval(safe, {
      roots: [
        { root: removal.root, readyAt, status: 'APPLIED' },
        { root: cleanup.root, readyAt, status: 'PENDING' },
      ],
    })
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
    expect(await readConfigurationRequest(env, cleanup), 'The guard did not apply the clean-up').toBe(0)

    await registerRemovedGuard(safe, {
      roots: [
        { root: removal.root, readyAt, status: 'APPLIED' },
        { root: cleanup.root, readyAt, status: 'APPLIED' },
      ],
    })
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
    const current = newRecipient()
    const added = newRecipient()
    const inForce = { token: SEPOLIA_USDC.address, recipients: [current.address] }
    const { safe, workspaceId } = await seedAllowlistSafe(safePage, journey, SINGLE_OWNER, { allowlisted: [current] })
    const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added.address] })
    const request = { guard: POLICY_GUARD, safe: safe.address, root }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active')
    await allowlist.startFromAddPolicy()
    await allowlist.selectSafe(SAFE_NAME)
    await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
    await allowlist.addRecipient(SEPOLIA_USDC.symbol, added.address)
    await allowlist.nextButton.click()
    await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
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
    expect(await permissionOf(journey, safe, added)).toBe(RECIPIENT_PERMISSION.NONE)
    expect(await permissionOf(journey, safe, current)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a requested removal is not applied before it expires, show it as expired and keep the allowlist active', async ({
    safePage,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = newRecipient()
    const inForce = { token: SEPOLIA_USDC.address, recipients: [recipient.address] }
    const { safe, workspaceId } = await seedAllowlistSafe(safePage, journey, SINGLE_OWNER, { allowlisted: [recipient] })
    const removal = { guard: POLICY_GUARD, safe: safe.address, root: removalRootOf(safe.address, inForce) }
    const cleanup = { guard: POLICY_GUARD, safe: safe.address, root: cleanupRootOf(safe.address) }

    const policies = new PoliciesPage(safePage)
    const allowlist = new RecipientAllowlistPage(safePage)
    const review = new TxReviewPage(safePage)
    await policies.goto(workspaceId)
    await allowlist.openPanel(safe.address)
    await allowlist.removeButton.click()
    await expect(allowlist.setupCalls).toHaveText(REMOVAL_REQUEST_CALLS)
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

    const removalReadyAt = await expireConfigurationRequest(env, removal)
    const cleanupReadyAt = await expireConfigurationRequest(env, cleanup)
    await registerAllowlist(safe, {
      allowlist: inForce,
      roots: [
        { root: removal.root, readyAt: removalReadyAt, status: 'PENDING' },
        { root: cleanup.root, readyAt: cleanupReadyAt, status: 'PENDING' },
      ],
    })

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
    expect(await permissionOf(journey, safe, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })

  test('should, when a transfer with a lower nonce is in the queue, keep the fully signed setup from being executed until the transfer is executed', async ({
    safePage,
    safeApiClient,
    journey,
  }) => {
    test.slow()
    const { env } = journey
    const recipient = newRecipient()
    const { safe, workspaceId } = await seedAllowlistSafe(safePage, journey, SINGLE_OWNER)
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
    await allowUsdcRecipientsAndContinue(allowlist, [recipient])
    await expect(allowlist.setupCalls).toHaveText(SETUP_CALLS)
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
    expect(await permissionOf(journey, safe, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)
  })
})
