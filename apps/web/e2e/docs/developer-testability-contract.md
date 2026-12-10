# Developer Testability Contract

**Audience**: Developers working on safe-wallet-monorepo.

**Purpose**: This is what QA automation needs from your code to write stable, maintainable tests. These are not suggestions — they are the contract between development and QA.

---

## 1. Semantic HTML First

Use semantic HTML elements (`button`, `input`, `select`, `heading`, `dialog`, `alert`) wherever possible. Playwright locates elements via ARIA roles — semantic HTML gives us stable selectors for free.

```tsx
// ✅ Testable — Playwright finds this with getByRole('button', { name: 'Send' })
<button onClick={handleSend}>Send</button>

// ❌ Hard to test — requires data-testid or fragile CSS selector
<div className="btn-primary" onClick={handleSend}>Send</div>
```

## 2. Add `data-testid` When Roles Aren't Enough

When semantic HTML doesn't provide a unique locator (e.g., multiple similar elements, dynamic lists, complex composite components), add `data-testid`:

```tsx
<div data-testid="pending-tx-widget">
  {transactions.map((tx) => (
    <div key={tx.id} data-testid={`tx-row-${tx.id}`}>
      ...
    </div>
  ))}
</div>
```

Rules for `data-testid`:

- Use descriptive, stable names: `data-testid="owner-list-item"` not `data-testid="div-3"`
- Never tie them to implementation: `data-testid="send-button"` not `data-testid="mui-btn-42"`
- Don't remove them without checking with QA — they may be used in automation

## 3. Accessible Labels on Form Fields

Every input, select, and textarea needs an accessible label. This is both an a11y requirement and a testability requirement.

```tsx
// ✅ Testable — Playwright finds this with getByLabel('Recipient address')
<label htmlFor="recipient">Recipient address</label>
<input id="recipient" />

// ❌ Not testable by label
<input placeholder="Enter address" />
```

## 4. Expose Loading and Error States

QA automation needs to know when the page is ready. If a component has loading, empty, or error states, make them distinguishable:

```tsx
// ✅ Testable — QA can wait for loading to finish, then assert content
{
  isLoading && <Skeleton data-testid="balance-skeleton" />
}
{
  error && <Alert variant="destructive">Failed to load balances</Alert>
}
{
  data && <BalanceList items={data.items} />
}

// ❌ Not testable — no signal that loading finished or failed
{
  data ? <BalanceList items={data.items} /> : null
}
```

## 5. Stable URLs and Routes

Every testable page should have a stable, bookmarkable URL. Tests navigate directly to URLs — they don't click through menus.

```
✅ /home?safe=sep:0x1234...  → stable, parameterized
✅ /balances?safe=sep:0x1234... → stable, parameterized
❌ /page/3?tab=2&view=grid    → fragile, position-dependent
```

## 6. Feature Flags Come From the Chain Config

Feature flags come from the chain config that CGW serves (`useHasFeature`). The isolated stack enables the flags listed under `on` in [`test-chain-features.json`](../environment/infra/scripts/cfg_management/test-chain-features.json); a flag that a Playwright spec needs goes there. Every flag declared in [`apps/web/config/remote-config.json`](../../config/remote-config.json) must be under `on` or under `off`; `config/remote-config.test.ts` fails otherwise. List the flag in `flags` of each spec that covers its feature in [`playwright-specs.mjs`](../environment/playwright-specs.mjs), and keep it `on` in the stack: a flag with `"enabled": true` needs such a spec, or a reason in [`released-without-e2e.json`](../environment/released-without-e2e.json). Test the state with the flag off in Jest, with `useHasFeature` mocked.

## 7. Setup Through the SDK and the Local APIs

Specs seed their data on the isolated stack through the Safe SDK, CGW and the local services (`e2e/src/seed/`, `e2e/environment/scenarios/`), and check the result through CGW and the fork. What a feature needs for this:

- **Read endpoints** — to check the outcome of an action in CGW
- **Predictable response shapes** — so a spec can poll for the state it expects

Test-only API routes are not needed.

## 8. Don't Break Existing Selectors

Before refactoring a component's DOM structure:

- Search for `data-testid` attributes on the elements you're changing
- Search for the component's visible text strings in `e2e/tests/`
- If you find matches, update the test locators in the same PR

Broken selectors = broken CI = blocked merges.

## 9. Test Pyramid Ownership

This is the most important section. Playwright E2E tests are the **top** of the pyramid, not the foundation. Which behaviour goes at which level: [Choose the test level](../../docs/TESTING.md#choose-the-test-level).

| Test level           | Owner                                                          | What it covers                                                       |
| -------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| **Unit tests**       | Developer                                                      | Rules and calculations: parsers, validators, formatters, hooks       |
| **Component tests**  | Developer                                                      | Components with props, user events and MSW fixtures of CGW responses |
| **Playwright specs** | QA owns the suite and advises; developers add and change specs | Flows that need a real browser or several real services together     |

**If your PR changes business logic, it should include unit/component tests.** A Playwright spec does not make up for missing lower-level coverage. If QA finds a gap, they flag it back to you — that's not a QA failure, it's the process working correctly.

---

## Quick Checklist for Every PR

Before marking a PR as "Ready for QA":

- [ ] Interactive elements use semantic HTML or have `data-testid`
- [ ] Form fields have accessible labels
- [ ] Loading/error/empty states are visually distinguishable
- [ ] Feature has a stable URL for direct navigation
- [ ] A flag that a Playwright spec needs is enabled on the isolated stack, and Jest covers the flag-off state
- [ ] Unit and component tests cover the business logic
- [ ] No existing `data-testid` attributes were removed without replacement
