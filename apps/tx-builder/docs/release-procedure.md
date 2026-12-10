# TX-Builder Release Procedure

The tx-builder is a Safe App served at `https://apps-portal.safe.global/tx-builder`. The CI workflow `.github/workflows/tx-builder-deploy.yml` deploys it.

## Environments

| Environment | URL                                             | Trigger            | Base path      |
| ----------- | ----------------------------------------------- | ------------------ | -------------- |
| PR Preview  | `https://{branch}--tx-builder.review.5afe.dev/` | Pull request       | `/`            |
| Staging     | `https://tx-builder.staging.5afe.dev/`          | Push to `dev`      | `/`            |
| Production  | `https://apps-portal.safe.global/tx-builder`    | Manual (see below) | `/tx-builder/` |

The preview and staging deployments run only for changes in `apps/tx-builder/**` or `packages/**`. The preview URL is posted as a comment on the PR.

## Production Release

1. **Bump the version** in `apps/tx-builder/package.json`.
2. **Merge the version bump** to `dev` via PR.
3. **Run the workflow**: go to [Actions > tx-builder Deploy](https://github.com/safe-global/safe-wallet-monorepo/actions/workflows/tx-builder-deploy.yml) and click "Run workflow" on the `dev` branch with `release` checked.

The workflow builds with `VITE_BASE_PATH=/tx-builder/`, creates the git tag `tx-builder-v{VERSION}` and a GitHub Release with the `.tar.gz` archive of the build, and dispatches a production promotion in the `safe-production-promotions` repository.

4. **Get the promotion approved**: the promotion waits there for reviewer approval. If it is not queued, the dispatch failed: run `tx-builder-production.yml` there manually with the tag.

## Base Path

Only the release build sets `VITE_BASE_PATH`, because production serves the app from `/tx-builder/`. Staging and previews serve from `/`. The `BrowserRouter` `basename` follows the base path.

## Rollback

Ask DevOps to deploy the `.tar.gz` from an earlier [GitHub Release](https://github.com/safe-global/safe-wallet-monorepo/releases) (filter by `tx-builder-v` tags).
