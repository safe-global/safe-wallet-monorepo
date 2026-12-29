# Drain Account Release Procedure

Drain Account is a Safe App served at `https://apps-portal.safe.global/drain-safe`. The CI workflow `.github/workflows/drain-safe-deploy.yml` deploys it.

## Environments

| Environment | URL                                             | Trigger            | Base path      |
| ----------- | ----------------------------------------------- | ------------------ | -------------- |
| PR Preview  | `https://{branch}--drain-safe.review.5afe.dev/` | Pull request       | `/`            |
| Staging     | `https://drain-safe.staging.5afe.dev/`          | Push to `dev`      | `/`            |
| Production  | `https://apps-portal.safe.global/drain-safe`    | Manual (see below) | `/drain-safe/` |

The preview and staging deployments run only for changes in `apps/drain-safe/**` or `packages/**`. The preview URL is posted as a comment on the PR.

## Production Release

1. **Bump the version** in `apps/drain-safe/package.json`.
2. **Merge the version bump** to `dev` via PR.
3. **Run the workflow**: go to [Actions > drain-safe Deploy](https://github.com/safe-global/safe-wallet-monorepo/actions/workflows/drain-safe-deploy.yml) and click "Run workflow" on the `dev` branch with `release` checked.

The workflow builds with `VITE_BASE_PATH=/drain-safe/`, creates the git tag `drain-safe-v{VERSION}` and a GitHub Release with the `.tar.gz` archive of the build, and dispatches a production promotion in the `safe-production-promotions` repository.

4. **Get the promotion approved**: the promotion waits there for reviewer approval. If it is not queued, the dispatch failed: run `drain-safe-production.yml` there manually with the tag.

## Base Path

Only the release build sets `VITE_BASE_PATH`, because production serves the app from `/drain-safe/`. Staging and previews serve from `/`.

## Rollback

Ask DevOps to deploy the `.tar.gz` from an earlier [GitHub Release](https://github.com/safe-global/safe-wallet-monorepo/releases) (filter by `drain-safe-v` tags).
