# Tx-Builder AI Contributor Guidelines

`apps/tx-builder` is a **Safe App** (runs in an iframe inside Safe{Wallet}) for composing and batching custom contract interactions.

## Stack divergence — root/web UI rules don't apply here

- **UI: MUI v6 + Emotion + styled-components.** The shadcn/Tailwind/vars.css rules from root and `apps/web` do not apply. Theme lives in `src/theme/` (MUI theme config).
- **State: React Context providers in `src/store/`** — not Redux/RTK.
- **Build: Vite.** Env vars use the `VITE_*` prefix (e.g. `VITE_TENDERLY_*`), not `NEXT_PUBLIC_*`.

## Commands

`yarn workspace @safe-global/tx-builder dev` (Vite dev server, port 4000) — plus the standard `build` / `test` / `lint` scripts.

Root `yarn verify:changed` doesn't cover this app; run `node scripts/verify.mjs --changed --workspace=tx-builder`.

## Testing

- Colocate unit tests.
- For a page test, render the whole app with `renderApp()` from `src/test/app.tsx`.
- Replace the host with the Safe Apps SDK fake in `src/test/sdk.ts`: `vi.mock('@safe-global/safe-apps-react-sdk', async () => (await vi.importActual<typeof SdkModule>('../test/sdk')).safeAppsReactSdkFake)`.
- Mock Sourcify, the Client Gateway and the Tenderly simulation API with the MSW server in `src/test/server.ts`.
- Test the builder's own forms, uploads, library and simulation here. The Playwright journey `apps/web/e2e/tests/e2e/tx-builder.spec.ts` covers only what needs the wallet around the iframe.
- `VITE_GATEWAY_URL` makes one Client Gateway serve every gateway request and the only ABI source; the isolated E2E stack sets it (see `apps/web/e2e/docs/ISOLATED_ENVIRONMENT.md`).

## Safe App constraints

The app talks to the host via `safe-apps-sdk` / `safe-apps-react-sdk` — no direct wallet connection; the host Safe provides the signer. Setup: [README.md](README.md). Releases: [docs/release-procedure.md](docs/release-procedure.md).
