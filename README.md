# <img src="https://github.com/user-attachments/assets/b8249113-d515-4c91-a12a-f134813614e8" height="60" valign="middle" alt="Safe{Wallet}" style="background: #fff; padding: 20px; margin: 0 -20px" />

# Safe{Wallet} monorepo

🌐 [Safe{Wallet} web app](/apps/web/README.md) ・ 📱 [Safe{Wallet} mobile app](/apps/mobile/README.md)

## Overview

Safe (formerly Gnosis Safe) is a multi-signature smart contract wallet for Ethereum and other EVM chains. This Yarn 4 workspace monorepo holds the web and mobile apps and the packages they share.

### Workspaces

- **apps/web** - Next.js web application ([README](/apps/web/README.md))
- **apps/web-tanstack** - A second runtime (TanStack Router + Vite) for the web app code
- **apps/mobile** - Expo/React Native mobile application ([README](/apps/mobile/README.md))
- **apps/tx-builder** and **apps/drain-safe** - Safe Apps that run in an iframe
- **packages/store** - Redux store and generated Client Gateway API, shared by web and mobile
- **packages/utils** - Utilities and TypeScript types, shared by web and mobile
- **packages/theme** - Design tokens, shared by web and mobile
- **packages/views** - Web-only presentation components and shadcn/ui primitives
- **config/** - Shared ESLint, TypeScript and test configuration

## Getting started

Use the Node.js version in [.nvmrc](.nvmrc). Corepack installs the Yarn version that `package.json` pins:

```bash
corepack enable
yarn install
```

Then start an app:

```bash
yarn workspace @safe-global/web dev
yarn workspace @safe-global/mobile start
```

Environment variables, tests and platform setup (iOS/Android) are in the [web README](/apps/web/README.md) and the [mobile README](/apps/mobile/README.md).

## Monorepo commands

Run a workspace script with `yarn workspace <workspace-name> <script>`, for example `yarn workspace @safe-global/web dev`.

The root `lint`, `type-check` and `test` scripts run through Turborepo for all workspaces:

```bash
yarn lint
yarn type-check
yarn test
yarn prettier       # check formatting; yarn prettier:fix writes the changes
```

Before you commit, run `yarn verify:changed` (web) or `yarn verify:web`. They run type-check, lint, the format check and the tests for the changed files. The pre-commit hook runs Prettier only.

The web E2E tests run with Playwright on an isolated local stack: [apps/web/e2e/docs/ISOLATED_ENVIRONMENT.md](apps/web/e2e/docs/ISOLATED_ENVIRONMENT.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). AI contributors, and people who work with them, start at [AGENTS.md](AGENTS.md): it links to the guide for each workspace.

## Release process

For information on releasing the web app, see the [release procedure](apps/web/docs/release-procedure.md).

## Ode to the repo

```
In ages past when Gnosis laid the founding stone,
A vault was wrought that no single key could own.
Where signatures must gather ere the gate will yield,
M-of-N doth guard the treasure, sworn and sealed.

Now Yarn doth wind its threads through hall and bower,
Binding web and mobile in a single tower.
Redux keeps the ledger, RTK Query rides afar,
Returning with the fetched gold beneath the evening star.

Chain by chain the watchers set their vigil wide,
Across th' EVM kingdoms, ever at the Safe's own side.
Storybook doth chronicle each component's tale,
And Playwright walks the paths where lesser tests would fail.

No `any` types shall darken these well-guarded lands —
That ancient law doth hold by Prettier's own hands.
Feature flags like waypoints mark what lies ahead,
And lazy loads awaken only where the road doth tread.

Long the name hath wandered — Gnosis once, now Safe it stands,
Yet still the vow endureth, written into typed commands:
That what you hold stays guarded, deep beyond all theft or flame,
For this the codebase liveth — and security its name.
```

---

If you have any questions or run into issues, feel free to open a discussion or contact the maintainers. Happy coding!
🚀
