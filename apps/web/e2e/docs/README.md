# Safe Wallet — Playwright E2E Tests

## When to write a Playwright test

Only when the behaviour needs a real browser or several real services together. Everything else goes in Vitest. The rule, with an example for each level: [Choose the test level](../../docs/TESTING.md#choose-the-test-level). How to write a readable test, in Vitest and Playwright: [Clean tests](../../../../docs/ai/testing-conventions.md#clean-tests).

## Where the specs run

Every spec runs on the isolated stack, locally and in CI. Setup, commands, the spec registry, scenarios and mocks: [ISOLATED_ENVIRONMENT.md](ISOLATED_ENVIRONMENT.md). Where the files go: [AGENTS.md](../AGENTS.md#layout).

## Write a journey

A journey is the default Playwright test. It acts in the UI as a user does, and checks the result where it lands: on chain and in CGW.

```ts
import { test, expect } from '../../src/fixtures/journey.fixture'

test('should execute a transfer when a second owner confirms the signature of the first', async ({
  safePage,
  safeApiClient,
  journey,
}) => {
  const safe = await seedSafe(journey, { owners: ['alice', 'bob'], threshold: 2 })
  const recipient = journey.newAddress()

  const sendTokens = new SendTokensPage(safePage)
  const queue = new TxQueuePage(safePage)
  const review = new TxReviewPage(safePage)
  await new HomePage(safePage).goto(safe.prefixedAddress)
  await sendTokens.open()
  await sendTokens.fillTransfer({ recipient, amount: AMOUNT })
  await sendTokens.nextButton.click()
  await review.sign()
  await expect.poll(async () => (await safeApiClient.getQueued(safe.address)).map(confirmationsOf)).toEqual([1])

  await journey.connectAs('bob')
  await queue.goto(safe.prefixedAddress)
  await queue.confirm(0)
  await review.continueAndExecute()
  await review.waitForExecution()

  await expect.poll(() => safeApiClient.getNonce(safe.address)).toBe(1)
  expect(await balanceOf(journey.env, recipient)).toBe(parseEther(AMOUNT))
})
```

Full spec: [multisig-confirm.spec.ts](../tests/e2e/multisig-confirm.spec.ts).

- **Seed what the test needs.** `seedSafe(journey, { owners, threshold })` deploys a new Safe for this test, names its owners, and puts its address in the report. The other functions in `src/seed/` add tokens, NFTs, queued transactions, proposers and more. Seed through the SDK and the local APIs, never through the UI.
- **Make new addresses with `journey.newAddress()`, after seeding the Safes.** It never shares the first or last 4 hex characters with an owner or a seeded Safe. A random address that does is an address-poisoning look-alike, and Safe Shield then blocks the review until the user confirms the risk.
- **Say who is connected.** The journey starts connected as `alice`. `journey.connectAs(owner)` connects another owner, who stays connected on every later navigation.
- **Check the outcome, not the screen only.** Poll CGW with `expect.poll` and `SafeApiClient` (`getNonce`, `getQueued`), and read the fork with `src/chain/`.
- **Register the spec** in `environment/playwright-specs.mjs`. A journey that seeds all its data gets `{}`; add `scenarios` and `safes` for scenario data, and `chains` for a fork besides Sepolia (see [ISOLATED_ENVIRONMENT.md](ISOLATED_ENVIRONMENT.md#specs)). `e2e:env:test` fails for a spec that is not registered.

Not every journey seeds a Safe: [create-safe.spec.ts](../tests/e2e/create-safe.spec.ts) creates one in the UI, because that is the behaviour under test, and [portfolio.spec.ts](../tests/e2e/portfolio.spec.ts) only reads a Safe that its scenario prepares.

## Mock a path the stack cannot produce

A spec may use `page.route` when the flow needs the browser and the stack cannot produce the path: an error, an expired session, a third-party answer. Mock the calls that path needs, and nothing more. Example: [step-up-auth.spec.ts](../tests/regression/step-up-auth.spec.ts) tests the unhappy paths of an action kept in `sessionStorage` across the Auth0 redirect.

When a spec mocks every call and the browser adds nothing, write the test in Vitest.

## Page objects and fixtures

- **Page objects hold locators and actions only.** Assertions belong in the test, so the reader sees what the test checks.
- **A page object action is one step of the user**, such as `review.signAndExecute()` or `sendTokens.fillTransfer(...)`. The test body then stays at one level of abstraction.
- **A fixture does not change state that the test does not show.** The journey fixture says who is connected; `connectAs` changes it in the test body.
- **Put a helper in a shared place on its second copy**, for example `src/api/transaction-items.ts`. Do not copy it into the next spec.
- Import `test` and `expect` from `src/fixtures/test.fixture` or `src/fixtures/journey.fixture`, never from `@playwright/test`. The fixtures seed the cookie consent and attach the failure evidence.

## Locators

Prefer `getByRole()`, then `getByLabel()`, then `getByText()`. `getByTestId()` is the last resort.

Always narrow `getByRole('alert')` with `.filter({ hasText })`: Next.js renders its route announcer as a `role="alert"` element on every page, so a bare `getByRole('alert')` resolves to two elements the moment a toast appears and fails strict mode.

## Assertions and waits

- Assert what the user sees and the state that the action changes, not each intermediate step or implementation detail.
- Use web-first assertions; they retry. Never read text and assert on the raw value.
- Never wait for time: `page.waitForTimeout()` is not allowed. Wait for a locator state, a URL, a response, or poll the backend with `expect.poll`.

## Parallel runs

Spec files run in parallel workers on one stack. The tests of one file run in one worker, in order, and share the data its scenarios prepare.

- A test that changes a Safe uses a Safe that no other test reads: one it seeds or creates.
- No test depends on another test or on the order of the tests.
- Data that a test creates gets a unique name, for example with `testInfo.testId`.

## Debugging a failed test

Each run writes its artifacts to `e2e/environment/artifacts/playwright/`, and CI uploads them for each shard:

- `html/` — the report. Open it with `yarn workspace @safe-global/web exec playwright show-report e2e/environment/artifacts/playwright/html`.
- `results/<test>/trace.zip` — open it with `yarn workspace @safe-global/web exec playwright show-trace <trace.zip>`. It replays each step with the DOM, the network calls and the console.
- `results/<test>/video.webm` and the screenshot at the failure.

A failed test also has these attachments: `page-url-on-failure` (start here), `console-errors`, `console-warnings`, `failed-network-requests` (4xx is a wrong request, 5xx is a service of the stack), `environment-info` and `test-data` (the Safes of the test).

To run the failed spec again, set `SAFE_E2E_SPECS` to its file name. When a service of the stack fails, read its log with `yarn workspace @safe-global/web e2e:env logs`.
