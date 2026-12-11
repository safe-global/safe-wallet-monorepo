# Mobile App AI Contributor Guidelines

Mobile-specific guidance for the Expo/React Native app under `apps/mobile/`. For monorepo-wide rules (Turborepo, theme system, Workflow, regression checklist, Security), see the root [AGENTS.md](../../AGENTS.md).

## Mobile Development (Expo + Tamagui)

- **UI Components** – Import components from `tamagui`, not from React Native, when Tamagui has one.
- **Theme System** – Use the theme tokens of `src/theme/tamagui.config.ts` (`$background`, `$primary`, …), never hard-coded values.
- **Component Structure** – Follow the container/presentation pattern in [docs/code-style.md](docs/code-style.md).
- **Icons** – Render custom icons with the `SafeFontIcon` component.
- **Feature flags** – Read a flag with `useHasFeature` from `src/hooks/useHasFeature.ts`, passing a key from `FEATURES` (`@safe-global/utils/utils/chains`). Declare every flag that mobile code reads in `config/remote-config.json`; `config/remote-config.test.ts` fails otherwise. Follow [config/README.md](config/README.md) to add or remove a flag: it has the rules for a mobile-only flag, a flag shared with web, and a flag read only inside `packages/utils`.

## Non-obvious commands

```bash
yarn workspace @safe-global/mobile generate:icons  # required after adding an icon for SafeFontIcon
yarn workspace @safe-global/mobile e2e:metro-ios   # then e2e:run (Maestro E2E, two steps)
yarn workspace @safe-global/mobile storybook:ios   # also storybook:android, storybook:web
```

Standard scripts (`test`, `test:watch`, `lint`, `type-check`, …) follow the usual names in `package.json`.

## Navigation (Expo Router)

Add a screen as a route file in the nearest route group of `src/app/`. Name a modal sheet `*-sheet.tsx`.

## Mobile-specific testing

- **Unit tests**: use `src/tests/test-utils.tsx` (custom render with providers), factories in `src/tests/factories/`, and the MSW server in `src/tests/server.ts` — don't hand-roll provider wrappers.
- **Waiting for an element to disappear**: use `waitForElementToBeRemoved`, not `waitFor(() => expect(queryBy…).toBeNull())` — each failed retry pretty-prints the whole React Native tree, which takes seconds per test on Jest 30.
- **E2E (Maestro)**: operational quick-start in [e2e/README.md](e2e/README.md); guidelines in [docs/e2e-tests-guidelines.md](docs/e2e-tests-guidelines.md).
- Cross-cutting unit-test conventions (Redux state assertions, MSW, faker) live in [docs/ai/testing-conventions.md](../../docs/ai/testing-conventions.md) — read it before writing tests.

## Mobile-specific common pitfalls

- **Shared code** – Edits to `packages/**` affect both platforms and aren't covered by app verify scripts — see [packages/AGENTS.md](../../packages/AGENTS.md).

## Code complexity

The code complexity rules in [../web/docs/code-style.md](../web/docs/code-style.md#code-complexity) apply to mobile too.

Before you change analytics, push notifications or the release flow, read the matching file in [docs/](docs/).
