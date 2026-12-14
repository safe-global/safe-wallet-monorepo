# Storybook Configuration Guidelines

Guidance for the Storybook **configuration** in this directory. For writing stories (taxonomy, mocking, fixtures, Argos), see the canonical [../docs/storybook-guide.md](../docs/storybook-guide.md). For component variant/styling rules, see [../AGENTS.md](../AGENTS.md#component-variants-over-custom-styling).

## Rules

- `preview.tsx` already adds the global `mswLoader`, `ShadcnProvider`, the light/dark theme sync and the viewport presets. Stories do not re-add them.
- Stories import `withMockProvider` from `@/storybook/decorators`. Never re-export decorators from `preview.tsx`: every story downloads its imports, and `withMockProvider` pulls in the whole store.
- `COVERAGE.md` is generated and git-ignored; create it with `yarn workspace @safe-global/web storybook:generate-coverage`.

## The `.storybook-vite` twin config

A parallel config dir `.storybook-vite/` backs the `storybook:vite` / `build-storybook:vite` scripts (Vite builder). When changing `main.ts` or `preview.tsx` here, check whether `.storybook-vite/` needs the same change.

## Visual sweep harness

The Argos render sweep is `scripts/storybook/render-sweep.ts` and the `sweep-*.ts` files next to it (repo root), run via `yarn workspace @safe-global/web storybook:sweep`. Workflow status and local usage: the guide's "Visual regression (Argos)" section.

Every sheet must be identical between runs of the same commit. Keep these when you change the sweep or the previews:

- Each story gets a fresh browser context, a seeded `Math.random` and `prefers-reduced-motion` (which `preview.tsx` turns into `MotionGlobalConfig.skipAnimations`).
- The clock starts at 2026-01-15 12:00 UTC and runs. Do not freeze it: a frozen clock stops lodash `debounce`. Mock dates use `mockNow()` from `src/stories/mocks/now.ts`.
- `IframeIcon` (every `TokenIcon`) is replaced by a plain-image mock (`mocks/iframeIcon.tsx`, aliased in both `main.ts` files): its sandboxed iframes paint too late on CI runners. The sweep reports any `srcdoc` iframe as `SRCDOC_IFRAME`.
- Full-page stories render with a viewport as tall as the page; a screen-sized layout (`min-h-screen`, `100vh`) keeps the default 900px.
- The sweep stops the resize events that a screenshot causes, because a popup that hears one flips above its anchor and stays there. Check popup stories over several runs: the flip comes in about one run in five.
- Stories tagged `skip-visual-test` are render-checked but not snapshotted.
