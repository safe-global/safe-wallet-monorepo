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
import { PoliciesPage } from '../../src/pages/policies.page'
import { type AllowlistRowChange, RecipientAllowlistPage } from '../../src/pages/recipient-allowlist.page'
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
const SINGLE_OWNER: OwnerSetup = { owners: ['alice'], threshold: 1 }
/** Alice starts every change and Bob confirms and executes it */
const TWO_OF_THREE: OwnerSetup = { owners: ['alice', 'bob', 'carol'], threshold: 2 }

/** The calls each reviewed transaction lists, in execution order */
const SETUP_CALLS = [/configureImmediately/, /setGuard/, /setModuleGuard/, /setFallbackHandler/]
const REQUEST_CALLS = [/requestConfiguration/]
const APPLY_CALLS = [/applyConfiguration/]

type OwnerSetup = { owners: OwnerName[]; threshold: number }
type Recipient = { address: string }

// Every run keeps its video, the evidence of the whole setup and apply flow for reviewers.
test.use({ video: 'on' })

const newRecipient = (): Recipient => ({ address: Wallet.createRandom().address })

/**
 * A Safe 1.5.0 with 10 USDC and 1 ETH in a Business Workspace; with `allowlisted`, it already enforces an allowlist
 * of USDC to those recipients.
 */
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

/** Picks the Safe in the open setup flow, allows USDC to `recipients` and continues to the review */
async function fillAllowlist(allowlist: RecipientAllowlistPage, recipients: Recipient[]): Promise<void> {
  await allowlist.selectSafe(SAFE_NAME)
  // The native transfer policy the wallet names is not one the indexer serves, so the allowlist covers USDC only.
  await allowlist.pickToken(SEPOLIA_USDC.symbol)
  await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
  for (const { address } of recipients) await allowlist.addRecipient(SEPOLIA_USDC.symbol, address)
  await allowlist.nextButton.click()
}

/** Picks the Safe of a live allowlist in the open setup, which turns into its edit, and allows USDC to `recipients` too */
async function extendAllowlist(allowlist: RecipientAllowlistPage, recipients: Recipient[]): Promise<void> {
  await allowlist.selectSafe(SAFE_NAME)
  await expect(allowlist.allowChip(SEPOLIA_USDC.symbol)).toHaveAttribute('aria-pressed', 'true')
  for (const { address } of recipients) await allowlist.addRecipient(SEPOLIA_USDC.symbol, address)
  await allowlist.nextButton.click()
}

/** The open review lists the transaction's calls, and its configuring call, the first, rule by rule */
async function expectReviewedCalls(allowlist: RecipientAllowlistPage, calls: RegExp[]): Promise<void> {
  await expect(allowlist.setupCalls).toHaveText(calls)
  await allowlist.setupCalls.first().click()
  await expect(allowlist.rules.first()).toContainText('Rule 1 of')
}

/**
 * Signs the reviewed transaction as the connected owner: on a 1/n Safe it executes at once; on a 2/n Safe the owner
 * only proposes it, and Bob confirms and executes it from the row of its `change` in the Policies table.
 */
async function signAndExecute(
  page: Page,
  context: SigningContext,
  calls: RegExp[],
  change: AllowlistRowChange,
): Promise<void> {
  const { safeApiClient, safe, setup } = context
  const review = new TxReviewPage(page)
  // Safe Shield trusts a Safe in the user's Workspace, so no review asks to confirm a risk.
  if (setup.threshold === 1) {
    await review.signAndExecute()
    return
  }
  await review.sign()
  await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
  await confirmFromPoliciesAsSecondOwner(page, context, calls, change)
}

type SigningContext = {
  journey: Journey
  safeApiClient: SafeApiClient
  safe: SeededSafe
  setup: OwnerSetup
  workspaceId: string
}

/**
 * Bob finds the queued allowlist transaction on the row of its `change` in the Policies table; its panel opens the
 * review, where they check the decoded calls, then confirm and execute it.
 */
async function confirmFromPoliciesAsSecondOwner(
  page: Page,
  { journey, safe, workspaceId }: Pick<SigningContext, 'journey' | 'safe' | 'workspaceId'>,
  calls: RegExp[],
  change: AllowlistRowChange,
): Promise<void> {
  const allowlist = new RecipientAllowlistPage(page)
  await journey.connectAs('bob')
  await new PoliciesPage(page).goto(workspaceId)
  await allowlist.openPanel(safe.address, change)
  await expect(allowlist.panel).toContainText('1 of 2 signatures')
  await allowlist.reviewTransactionButton.click()
  await expectReviewedCalls(allowlist, calls)
  const review = new TxReviewPage(page)
  await review.continueAndExecute()
  await review.waitForExecution()
}

/**
 * Reloads until CGW serves the registered change: the rules in force are active and no row of a change is left. CGW
 * can serve its cached policy state for up to a minute.
 */
async function expectServedAllowlist(page: Page, workspaceId: string, safe: SeededSafe): Promise<void> {
  const policies = new PoliciesPage(page)
  const allowlist = new RecipientAllowlistPage(page)
  await expect(async () => {
    await policies.goto(workspaceId)
    await expect(allowlist.row(safe.address)).toContainText('Active', { timeout: 5_000 })
    await expect(allowlist.changeRows(safe.address)).toHaveCount(0)
  }).toPass({ timeout: 90_000 })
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
      await policies.goto(workspaceId)
      await allowlist.startFromCatalogue()
      await fillAllowlist(allowlist, [recipient])

      await expectReviewedCalls(allowlist, SETUP_CALLS)
      await signAndExecute(safePage, { journey, safeApiClient, safe, setup, workspaceId }, SETUP_CALLS, 'setup')

      await expect
        .poll(() => readGuardSlots(journey.env, safe.address))
        .toEqual({ transactionGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD })
      expect(await permissionOf(journey, safe, recipient)).toBe(RECIPIENT_PERMISSION.ALWAYS)

      await registerAllowlist(safe, { allowlist: { token: SEPOLIA_USDC.address, recipients: [recipient.address] } })
      await expectServedAllowlist(safePage, workspaceId, safe)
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
      const signing = { journey, safeApiClient, safe, setup, workspaceId }

      const policies = new PoliciesPage(safePage)
      const allowlist = new RecipientAllowlistPage(safePage)
      await policies.goto(workspaceId)
      await expect(allowlist.row(safe.address)).toContainText('Active')

      // The setup of a Safe that has an allowlist is the edit of that allowlist, which requests only the change.
      await allowlist.startFromAddPolicy()
      await extendAllowlist(allowlist, [added])
      await expectReviewedCalls(allowlist, REQUEST_CALLS)
      await signAndExecute(safePage, signing, REQUEST_CALLS, 'edit')

      const root = changeRootOf({ token: SEPOLIA_USDC.address, recipients: [added.address] })
      const request = { guard: POLICY_GUARD, safe: safe.address, root }
      await expect.poll(() => readConfigurationRequest(env, request)).toBeGreaterThan(0)
      const readyAt = await readConfigurationRequest(env, request)
      await registerAllowlist(safe, {
        allowlist: { token: SEPOLIA_USDC.address, recipients: [current.address] },
        roots: [{ root: request.root, readyAt, status: 'PENDING' }],
      })

      // The owner who started the change applies it.
      if (setup.threshold > 1) await journey.connectAs('alice')
      // CGW can still serve the policies it cached before the request was registered, so reload until it doesn't.
      await expect(async () => {
        await policies.goto(workspaceId)
        await allowlist.openPanel(safe.address, 'edit')
        await expect(allowlist.disabledPanelAction).toBeVisible({ timeout: 5_000 })
      }).toPass({ timeout: 90_000 })
      await expect(allowlist.reviewTransactionButton).toHaveCount(0)

      await mineBlockAt(env, readyAt)
      // Fakes the browser clock from here on; the panel reads the time when it renders, so it is opened again.
      await safePage.clock.setSystemTime(new Date((readyAt + 1) * 1000))
      await allowlist.closePanel()
      await allowlist.openPanel(safe.address, 'edit')
      await expect(allowlist.reviewTransactionButton).toBeEnabled()
      await expect(allowlist.disabledPanelAction).toHaveCount(0)

      await allowlist.reviewTransactionButton.click()
      await expectReviewedCalls(allowlist, APPLY_CALLS)
      if (setup.threshold === 1) {
        await new TxReviewPage(safePage).signAndExecute()
      } else {
        await new TxReviewPage(safePage).sign()
        await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])
        // The queued apply shows on the row of the edit until it executes, with the signatures it still needs.
        await confirmFromPoliciesAsSecondOwner(safePage, signing, APPLY_CALLS, 'edit')
      }

      await expect.poll(() => readConfigurationRequest(env, request)).toBe(0)
      expect(await permissionOf(journey, safe, added)).toBe(RECIPIENT_PERMISSION.ALWAYS)

      await registerAllowlist(safe, { allowlist: changed, roots: [{ root: request.root, readyAt, status: 'APPLIED' }] })
      await expectServedAllowlist(safePage, workspaceId, safe)
      await allowlist.openPanel(safe.address)
      await expect(allowlist.islandRecipients(SEPOLIA_USDC.symbol)).toHaveCount(2)
      await expect(allowlist.tokenIsland(SEPOLIA_USDC.symbol)).toContainText(short(added.address))
    })
  }
})
