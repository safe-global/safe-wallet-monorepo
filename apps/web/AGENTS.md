# Web App AI Contributor Guidelines

Web-specific guidance for the Next.js app under `apps/web/`. For monorepo-wide rules, see the root [AGENTS.md](../../AGENTS.md). For E2E, see [e2e/AGENTS.md](e2e/AGENTS.md) (Playwright). For story authoring, see [docs/storybook-guide.md](docs/storybook-guide.md).

## Web-specific principles

- New features must be created in a separate folder inside `src/features/` – only components, hooks, and services used globally across many features belong in top-level folders inside `src/`
- Each new feature must be behind a feature flag (stored on the CGW API in chains configs); read it in code with `useHasFeature` from `src/hooks/useChains.ts`, passing a flag from `FEATURES` (imported from `@safe-global/utils/utils/chains`). Declare every flag that web code reads in `apps/web/config/remote-config.json`; `remote-config.test.ts` fails otherwise. Follow [config/README.md](config/README.md) to add, release or remove a flag
- A new Redux slice must be exported from `src/store/slices.ts` and registered in the `rootReducer` in `src/store/index.ts`; adding it to `persistedSlices` there both persists it to localStorage **and** syncs it across tabs (`persistStore.ts` and `broadcast.ts` share that list)
- Use theme variables from vars.css instead of hard-coded CSS values
- Build UI from the shadcn/ui primitives in `@safe-global/views/components/ui/*` (Tailwind); MUI/Emotion are removed
- **Put as much markup as possible in `packages/views`.** New UI is a view in `packages/views/src/features/<feature>/components/` that only turns props into markup. The component in `apps/web` calls the hooks, the store and the router, and renders that view with the results. Code that is still in `apps/web` is not an example to follow. What may go in a view: [packages/views/AGENTS.md](../../packages/views/AGENTS.md).
- **Never hand-roll a modal scrim.** Anything that dims the page behind it — a dialog, alert dialog, sheet, drawer, backdrop-ed select — renders `overlayVariants()` from [`@safe-global/views/components/ui/overlay`](../../packages/views/src/components/ui/overlay.ts); `overlay.test.tsx` fails if a surface drifts. Anchored surfaces (popovers, dropdowns, menus, tooltips) have no scrim.
- **A new dialog or tour that opens without a click goes through the overlay queue**, and an existing one moves to it when you change how it opens. Render it only while `useOverlay({ kind, isDue, onShown })` from `src/services/overlay-queue/useOverlay.ts` returns true, pick a kind from `kinds.ts`, and write "seen" flags in `onShown`. Never check whether another feature's dialog is open.
- **Log an error where it is caught, never from render** (component body, `useMemo`, `useEffect` keyed on an error): render re-runs and reports one failure many times. Patterns: [docs/error-logging.md](docs/error-logging.md).
- **Tracking stays out of component logic.** A "viewed" event is `useTrackOnce` from `src/services/analytics/useTrackOnce.ts` (pass `ready` when the data arrives after mount); a pure click event wraps the control in `components/common/Track`; an event that mirrors an API result is sent by a store listener on the endpoint's `matchFulfilled`, with props from the request args, the response or the RTK cache (see `features/spaces/public/store/workspaceTrackingListener.ts`). Call `trackEvent` from a handler only when the handler also does something for the event, such as storing state.
- **Don't add `next/*` imports that have a plain replacement; we are migrating away from Next.** Use `<a>` instead of `next/link` for external links. Routing and document APIs (`next/router`, `next/navigation`, `next/link` for internal routes, `next/head`, `next/document`) have no replacement yet, so keep using them.

## Component variants over custom styling

Use a component's variant/size prop before a one-off `className`. When a pattern recurs (~3 places), add a variant or a preset. The `UI/Button` → Guidelines and `UI/Input` stories are the variant/size reference.

- **On `<Button>`, `className` is layout-only** (`w-full`, margins, grid placement); size/skin utilities are **ESLint-enforced errors** (`no-restricted-syntax` in `eslint.config.mjs`). The only sanctioned escape is a justified `// eslint-disable-next-line no-restricted-syntax -- <reason>` — when a pattern recurs, add a size/variant to `packages/views/src/components/ui/button.tsx` rather than disabling.
- **Prefer the closed presets in `components/common/`** (`SubmitButton`, `ActionBar`+`ActionButton`, `DialogActions`, `OnboardingFooter`, `IconAction`) over the raw primitive — they take semantic props and reject styling `className` at the type level.
- **`@shadcn/lint` (`shadcn/*` rules in `eslint.config.mjs`) checks every class on a design-system component and in `src/**/*.tsx`**: `className` on a component is layout-only unless its contract allows more, colors must be theme tokens from `src/styles/shadcn.css`, and classes must be ones Tailwind generates. Raw colors and unknown classes are errors; restyling, arbitrary values, inline styles and CSS-module classes on components are warnings to burn down. Fix a hit with the variant, size or token the message suggests; if none fits, add it to the primitive in `packages/views/src/components/ui/` or the theme, and treat that as a design decision. Disable a rule on one line only for a value the theme cannot express, with the reason in the comment.
- **`--input` is the field fill token, not a border colour** — a visible field/button border uses `border-border`, never `border-input` or hard-coded `border-gray-*`. Don't re-declare borders/backgrounds on the field primitives.

## Feature Architecture Import Rules

Each feature's `public/` folder is its only entry point. Import the one file you need, for example `@/features/recovery/public/components/RecoveryList`; `public/` uses the private folder names (`components/`, `hooks/`, `store/`, `services/`, `utils/`); inside a feature, use relative imports. No `index.ts` under `public/`, and no value re-exports (`export … from`) in `src/features`: a re-export makes every importer depend on every re-exported file, which ties features into one import cycle and makes `jest --findRelatedTests` select most of the suite.

- **Public components** are gated and lazy: `gatedDynamic(FEATURES.X, () => import('../../components/Y'))` from `@/utils/gatedDynamic`. Consumers do not check the flag. A component that must render with the current chain's flag off uses `dynamic()` with a one-line reason.
- **Public hooks** run on every chain, so make one public only for a cheap value. If it reads its feature's flag, it returns a neutral value (`false`, `[]`, `undefined`) when the flag is off and has a flag-off test. It loads heavy libraries inside its async step.

ESLint enforces the `public/` boundary for every feature (`config/eslint/feature-public-imports.mjs`). Full guide, with the exceptions: [docs/feature-architecture.md](docs/feature-architecture.md).

## Web Testing

Before writing or changing any test, read [docs/ai/testing-conventions.md](../../docs/ai/testing-conventions.md) (cross-cutting) and [docs/TESTING.md](docs/TESTING.md) (web). Two traps it covers: `window.location` is non-configurable in jsdom, and every test runs on a fake clock with a fixed start.

- **E2E:** E2E tests are Playwright — `e2e/` ([e2e/AGENTS.md](e2e/AGENTS.md); canonical rules in [e2e/docs/README.md](e2e/docs/README.md); answer the 4 questions in [e2e/docs/AI_TEST_OUTPUT_FORMAT.md](e2e/docs/AI_TEST_OUTPUT_FORMAT.md) before writing any test).
- **Write each test at the lowest level that can show the behaviour.** Playwright only for what needs a real browser or several real services together; everything else goes in Jest. A Playwright test does not make up for missing unit and component tests. Levels, examples and when to mock: [docs/TESTING.md](docs/TESTING.md#choose-the-test-level).

## Storybook

Run: `yarn workspace @safe-global/web storybook` (port 6006). Every new component gets a story, colocated with it and with an explicit `meta.title`. Full reference — title taxonomy, fixtures, MSW patterns, decorator stacking, Argos: [docs/storybook-guide.md](docs/storybook-guide.md).

Choosing a setup:

1. **No store/API needs** → plain `Meta`/`StoryObj`.
2. **Redux hooks only** → `decorators: [withMockProvider()]` from `@/storybook/decorators`.
3. **Pages/widgets needing API mocks** → `createMockStory` from `@/stories/mocks` — don't hand-roll `StoreDecorator`/provider stacks/MSW handlers.

```typescript
const setup = createMockStory({ scenario: 'efSafe', wallet: 'connected', layout: 'fullPage' })
// scenario: efSafe | vitalik | empty | spamTokens | safeTokenHolder
// layout: none | paper | withSidebar | fullPage · wallet: disconnected | connected | owner | nonOwner
export const Default: Story = { parameters: { ...setup.parameters }, decorators: [setup.decorator] }
```

Don't add `loaders: [mswLoader]` — it is global in `preview.tsx`. Don't override feature flags unless testing a disabled state.

**Visual regression (Argos) runs on every PR**, and the PR cannot merge until someone approves the changed sheets in Argos. To check a change before you push, run `yarn workspace @safe-global/web storybook:sweep -- --shots=<dir>` locally. Opt flaky/animated stories out of snapshots with `tags: ['skip-visual-test']` (still render-checked).

## Web-specific common pitfalls

1. **Use `dynamic()` inside a feature only in its public components** – private code loads with the public component that wraps it (see [Feature Architecture Import Rules](#feature-architecture-import-rules) above).
2. **CSS-module padding silently beaten by variant utilities** – shadcn primitives ship group-data variant utilities (e.g. Card's `group-data-[size=none]/card:px-0`) whose two-class selectors outrank a single CSS-module class. If a module style does not apply, check for a competing variant utility before adding more CSS. Prefer utility classes at the call site; when a module must win, document the `!important`.
3. **`<img height={24}>` doesn't size images** – Tailwind's preflight sets `img { height: auto }`, which overrides the HTML `height` attribute. Always size raster images with classes (`className="h-6 w-auto"`), never attributes.
4. **Unit tests don't see layout** – verify any UI-affecting change visually: check the component's story (or the live page) yourself, and review its Argos diff on the PR (see [Storybook](#storybook) above). Never ship a story that permanently renders skeletons/blank without a doc comment saying so.
5. **Don't rebuild field chrome out of raw divs + CSS modules** – `NumberField`/`Field`/`InputGroup` already provide the label (with error coloring), the outline, focus ring, and inline-start/end adornment slots. The variant lint cannot catch this. If a field needs something the primitives lack, extend the primitive, don't wrap it.
6. **`packages/views/src/components/ui/` primitives are managed via the shadcn CLI** – read [packages/views/src/components/ui/README.md](../../packages/views/src/components/ui/README.md) before hand-editing them.
7. **The app builds with Turbopack; there is no `webpack()` config** – bundler setup lives in `turbopack` in `next.config.mjs` (SVGR rule, `bn.js` alias, dev page stub). The PWA service worker and SRI are post-build steps on `out/`: after `next build`, `yarn build` runs `scripts/integrity-hashes.cjs` (patches the Turbopack chunk loader, hashes every chunk, adds `integrity` to every page) and then `scripts/build-service-worker.mjs` (Workbox precache + the `src/service-workers` push worker). Keep that order: the precache must see the final files. Both skip unless `NODE_ENV` is `production`. Run `next build` alone and you get neither. Turbopack's CSS parser rejects a bare `:global .x` in CSS modules; write `:global(.x)`.
8. **Page code never runs on the server in `next dev`** – a Turbopack loader rule replaces each page with `scripts/dev-server-page-stub-loader.cjs` for the server compile, and `_app.tsx` renders nothing until the client mounts. Production builds and the static export do not use the stub.
9. **`package.json` does not hold the release version** – the build writes it from the `release/X.Y.Z-web` branch name, so never commit a version bump. A fix for a release in QA lands on `dev` first, then goes into the release branch through a cherry-pick PR ([docs/release-procedure.md](docs/release-procedure.md)).

## Code complexity

See [docs/code-style.md](docs/code-style.md) for code complexity guidelines (lookup tables, early returns, switch for type discrimination, nesting limits).
