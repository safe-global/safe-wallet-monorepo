<!-- SPDX-License-Identifier: FSL-1.1-MIT -->

# Dev Container

A development environment for the Safe{Wallet} monorepo with Node, Yarn 4 and the Claude Code setup the team uses. It needs Docker on the host and an IDE with Dev Container support.

## Open in your IDE

The Dev Containers extension is IDE-specific:

- **VS Code:** install **Dev Containers** (`ms-vscode-remote.remote-containers`).
- **Cursor:** install the **Dev Containers** extension from Cursor's own marketplace. Cursor cannot use the Microsoft one.

Then run **Dev Containers: Reopen in Container** from the Command Palette. The container runs `yarn install --immutable` when it is created.

## Resources & ports

- Port **3000** is forwarded for the web app (`yarn workspace @safe-global/web dev`).
- [`docker-compose.yml`](./docker-compose.yml) sets the memory and CPU limits (16 GB / 4 CPUs). They only share out what the Docker VM has: raise the VM limit in **Docker Desktop → Settings → Resources** first if needed.
