import { type Page } from '@playwright/test'
import { Wallet, parseUnits } from 'ethers'
import { confirmationsOf } from '../../src/api/transaction-items'
import type { SafeApiClient } from '../../src/api/safe-api-client'
import {
  RECIPIENT_PERMISSION,
  mineBlockAt,
  readConfigurationRequest,
  readGuardSlots,
  readRecipientPermission,
} from '../../src/chain/policy-guard'
import { test, expect, type Journey, type OwnerName } from '../../src/fixtures/journey.fixture'
import { HomePage } from '../../src/pages/home.page'
import { PoliciesPage } from '../../src/pages/policies.page'
import { type AllowlistRowChange, RecipientAllowlistPage } from '../../src/pages/recipient-allowlist.page'
import { SafeShieldPage } from '../../src/pages/safe-shield.page'
import { SendTokensPage } from '../../src/pages/send-tokens.page'
import { TxReviewPage } from '../../src/pages/tx-review.page'
import {
  ERC20_TRANSFER_POLICY,
  POLICY_GUARD,
  changeRootOf,
  installPolicyEngine,
  registerAllowlist,
  seedAllowlist,
} from '../../src/seed/policy-guard'
import { type SeededSafe, seedSafe } from '../../src/seed/safe'
import { short } from '../../environment/scenarios/chain.mjs'
import { SEPOLIA_USDC, seedTokenBalance, waitForNativeBalance } from '../../src/seed/tokens'
import { seedBusinessWorkspace } from '../../src/seed/workspace'

const SAFE_NAME = 'Treasury'
const USDC_BALANCE = '10'
const USDC_TRANSFER = '1'
const SINGLE_OWNER: OwnerSetup = { owners: ['alice'], threshold: 1 }
const TWO_OF_THREE: OwnerSetup = { owners: ['alice', 'bob', 'carol'], threshold: 2 }
const CGW_POLICY_CACHE_TIMEOUT_MS = 90_000

const SETUP_CALLS = [/configureImmediately/, /setGuard/, /setModuleGuard/, /setFallbackHandler/]
const REQUEST_CALLS = [/requestConfiguration/]
const APPLY_CALLS = [/applyConfiguration/]

type OwnerSetup = { owners: OwnerName[]; threshold: number }
type Recipient = { address: string }
type QueuedChange = { journey: Journey; safe: SeededSafe; workspaceId: string }

test.use({ video: 'on' })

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

async function openQueuedChangeAsBob(
  page: Page,
  { journey, safe, workspaceId }: QueuedChange,
  change: AllowlistRowChange,
): Promise<void> {
  await journey.connectAs('bob')
  await new PoliciesPage(page).goto(workspaceId)
  await new RecipientAllowlistPage(page).openPanel(safe.address, change)
}

async function reloadUntilCgwServes(
  policies: PoliciesPage,
  workspaceId: string,
  served: () => Promise<void>,
): Promise<void> {
  await expect(async () => {
    await policies.goto(workspaceId)
    await served()
  }).toPass({ timeout: CGW_POLICY_CACHE_TIMEOUT_MS })
}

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
      } else {
        await review.sign()
        await expect.poll(() => queuedConfirmations(safeApiClient, safe)).toEqual([1])
        await openQueuedChangeAsBob(safePage, { journey, safe, workspaceId }, 'setup')
        await expect(allowlist.panel).toContainText('1 of 2 signatures')
        await allowlist.reviewTransactionButton.click()
        await expect(allowlist.setupCalls).toHaveText(SETUP_CALLS)
        await allowlist.setupCalls.first().click()
        await expect(allowlist.rules.first()).toContainText('Rule 1 of')
        await review.continueAndExecute()
        await review.waitForExecution()
      }

      await expect
        .poll(() => readGuardSlots(journey.env, safe.address))
        .toEqual({ transactionGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD })
      expect(await permissionOf(journey, safe, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)

      await registerAllowlist(safe, { allowlist: { token: SEPOLIA_USDC.address, recipients: [recipient.address] } })
      await reloadUntilCgwServes(policies, workspaceId, async () => {
        await expect(allowlist.row(safe.address)).toContainText('Active', { timeout: 5_000 })
        await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
      })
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
      const queued = { journey, safe, workspaceId }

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
      } else {
        await review.sign()
        await expect.poll(() => queuedConfirmations(safeApiClient, safe)).toEqual([1])
        await openQueuedChangeAsBob(safePage, queued, 'edit')
        await expect(allowlist.panel).toContainText('1 of 2 signatures')
        await allowlist.reviewTransactionButton.click()
        await expect(allowlist.setupCalls).toHaveText(REQUEST_CALLS)
        await allowlist.setupCalls.first().click()
        await expect(allowlist.rules.first()).toContainText('Rule 1 of')
        await review.continueAndExecute()
        await review.waitForExecution()
      }

      const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added.address] })
      const request = { guard: POLICY_GUARD, safe: safe.address, root }
      await expect.poll(() => readConfigurationRequest(env, request)).toBeGreaterThan(0)
      const readyAt = await readConfigurationRequest(env, request)
      await registerAllowlist(safe, {
        allowlist: { token: SEPOLIA_USDC.address, recipients: [current.address] },
        roots: [{ root: request.root, readyAt, status: 'PENDING' }],
      })

      if (setup.threshold > 1) await journey.connectAs('alice')
      await reloadUntilCgwServes(policies, workspaceId, async () => {
        await allowlist.openPanel(safe.address, 'edit')
        await expect(allowlist.disabledPanelAction).toBeVisible({ timeout: 5_000 })
      })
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
        await review.signAndExecute()
      } else {
        await review.sign()
        await expect.poll(() => queuedConfirmations(safeApiClient, safe)).toEqual([1])
        await openQueuedChangeAsBob(safePage, queued, 'edit')
        await expect(allowlist.panel).toContainText('1 of 2 signatures')
        await allowlist.reviewTransactionButton.click()
        await expect(allowlist.setupCalls).toHaveText(APPLY_CALLS)
        await allowlist.setupCalls.first().click()
        await expect(allowlist.rules.first()).toContainText('Rule 1 of')
        await review.continueAndExecute()
        await review.waitForExecution()
      }

      await expect.poll(() => readConfigurationRequest(env, request)).toBe(0)
      expect(await permissionOf(journey, safe, added)).toBe(RECIPIENT_PERMISSION.ALWAYS)

      await registerAllowlist(safe, { allowlist: changed, roots: [{ root: request.root, readyAt, status: 'APPLIED' }] })
      await reloadUntilCgwServes(policies, workspaceId, async () => {
        await expect(allowlist.row(safe.address)).toContainText('Active', { timeout: 5_000 })
        await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
      })
      await allowlist.openPanel(safe.address)
      await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(2)
      await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(added.address))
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
})
