# <img src="https://github.com/user-attachments/assets/b8249113-d515-4c91-a12a-f134813614e8" height="60" valign="middle" alt="Safe{Wallet}" style="background: #fff; padding: 20px; margin: 0 -20px" />

# Safe{Wallet} monorepo

🌐 [Safe{Wallet} web app](/apps/web/README.md) ・ 📱 [Safe{Wallet} mobile app](/apps/mobile/README.md)

## Overview

Welcome to the Safe{Wallet} monorepo! Safe (formerly Gnosis Safe) is a multi-signature smart contract wallet for Ethereum and other EVM chains, requiring multiple signatures to execute transactions.

This repository houses both web and mobile applications along with shared packages, managed under a unified structure using Yarn Workspaces. The monorepo setup simplifies dependency management and ensures consistent development practices across projects.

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

> [!IMPORTANT]
>
> For detailed setup instructions and platform-specific development guides, please refer to the dedicated README files:
>
> - **[Web App Documentation](/apps/web/README.md)** - Complete guide for the Next.js web application
> - **[Mobile App Documentation](/apps/mobile/README.md)** - Complete guide for the mobile application, including iOS/Android setup

## Getting started

To get started, ensure you have the required tools installed and follow these steps:

### Prerequisites

- **Node.js**: Use the version in [.nvmrc](.nvmrc).
- **Yarn**: Yarn 4. Corepack installs the version that `package.json` pins.

to install it with the latest node version you can simply do

```bash
corepack enable
```

and then just run

```bash
yarn
```

This will install the required version of yarn and resolve all dependencies.

> [!NOTE]
>
> Corepack is a tool to help with managing versions of your package managers. It exposes binary proxies for each supported package manager that, when called, will identify whatever package manager is
> configured for the current project, download it if needed, and finally run it.

### Initial setup

1. Clone the repository:

```bash
git clone <repo-url>
cd monorepo
```

2. Install dependencies:

```bash
yarn install
```

### Quick start commands

```bash
# Run web app in development mode
yarn workspace @safe-global/web dev

# Run mobile app in development mode
yarn workspace @safe-global/mobile start

# Run tests for web
yarn workspace @safe-global/web test

# Run Storybook for web
yarn workspace @safe-global/web storybook
```

> [!TIP]
>
> For comprehensive setup instructions, environment variables, testing, and platform-specific workflows, see:
>
> - **[Web App README](/apps/web/README.md)** - Environment setup, E2E tests, Storybook, and more
> - **[Mobile App README](/apps/mobile/README.md)** - iOS/Android setup, Maestro E2E tests, Expo configuration, and more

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
