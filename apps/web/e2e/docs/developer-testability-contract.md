# Developer Testability Contract

What the Playwright specs need from the app code. These are not suggestions — they are the contract between development and QA.

## 1. Semantic HTML First

Use semantic HTML elements (`button`, `input`, `select`, `heading`, `dialog`, `alert`), not a `div` with a click handler. Playwright locates elements by ARIA role.

## 2. Add `data-testid` When Roles Aren't Enough

When a role does not give a unique locator (several similar elements, dynamic lists, composite components), add `data-testid`:

- Use descriptive, stable names: `data-testid="owner-list-item"` not `data-testid="div-3"`
- Never tie them to implementation: `data-testid="send-button"` not `data-testid="mui-btn-42"`
- Don't remove them without checking with QA — they may be used in automation

## 3. Accessible Labels on Form Fields

Every input, select, and textarea needs an accessible label. A placeholder is not a label.

## 4. Expose Loading and Error States

Render the loading, empty and error states as distinguishable elements (a skeleton, an alert). A spec cannot wait for a component that renders `null` until its data arrives.

## 5. Stable URLs and Routes

Every testable page needs a stable, parameterized URL such as `/balances?safe=sep:0x1234...`. Specs navigate to URLs — they don't click through menus.

## 6. Feature Flags Come From the Chain Config

Feature flags come from the chain config that CGW serves (`useHasFeature`).

- Every flag declared in [`apps/web/config/remote-config.json`](../../config/remote-config.json) must be under `on` or under `off` in [`test-chain-features.json`](../environment/infra/scripts/cfg_management/test-chain-features.json); `config/remote-config.test.ts` fails otherwise. A flag that a Playwright spec needs goes under `on`.
- List the flag in `flags` of each spec that covers its feature in [`playwright-specs.mjs`](../environment/playwright-specs.mjs).
- A flag with `"enabled": true` needs such a spec, or a reason in [`released-without-e2e.json`](../environment/released-without-e2e.json).
- Test the state with the flag off in Vitest, with `useHasFeature` mocked.

## 7. Setup Through the SDK and the Local APIs

Specs seed their data through the Safe SDK, CGW and the local services, and check the result through CGW and the fork. A feature needs read endpoints with predictable response shapes for this. Do not add test-only API routes.

## 8. Don't Break Existing Selectors

Before refactoring a component's DOM structure:

- Search for `data-testid` attributes on the elements you're changing
- Search for the component's visible text strings in `e2e/tests/`
- If you find matches, update the test locators in the same PR

## 9. Test Pyramid Ownership

Playwright specs are the **top** of the pyramid, not the foundation. Which behaviour goes at which level: [Choose the test level](../../docs/TESTING.md#choose-the-test-level).

| Test level           | Owner                                                          |
| -------------------- | -------------------------------------------------------------- |
| **Unit tests**       | Developer                                                      |
| **Component tests**  | Developer                                                      |
| **Playwright specs** | QA owns the suite and advises; developers add and change specs |

**If your PR changes business logic, it must include unit or component tests.** A Playwright spec does not make up for missing lower-level coverage.
