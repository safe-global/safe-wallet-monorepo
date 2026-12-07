# Environments

We have several environments where the app can be deployed:

| Env        | URL                                                     | Purpose                     | How it's deployed                                                                   | Backend env    |
| ---------- | ------------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------- | -------------- |
| local      | http://localhost:3000/app                               | local development           | `yarn start`                                                                        | staging        |
| PRs        | `https://<PR_NAME>--walletweb.review.5afe.dev/`         | peer review & feature QA    | for all PRs on push                                                                 | staging        |
| dev        | https://safe-wallet-web.dev.5afe.dev/                   | preview of all WIP features | on push to the `dev` branch                                                         | staging        |
| release    | `https://release-X-Y-Z-web--walletweb.review.5afe.dev/` | QA of a release             | on push to the `release/X.Y.Z-web` branch                                           | staging        |
| production | https://app.safe.global/                                | live app                    | published from a release branch (see the [release procedure](release-procedure.md)) | **production** |

Builds other than production use the staging backend. The **Use prod CGW** switch in the sidebar footer changes them to the production backend, for example to test all chains.

## Lifecycle of a feature

After a feature enters the development cycle (i.e. is in a sprint), it goes through the following steps:

### Development & QA

1. Developer starts working on the feature
2. Developer creates a Pull Request and assigns a reviewer
3. Reviewer leaves feedback until the PR is approved
4. QA engineer starts testing the branch on a deployed site (each PR has one, see the table above)
5. Once QA gives a green light, the branch is merged to the `dev` branch

### Release

The [release procedure](release-procedure.md) describes each step. In short:

1. A release branch `release/X.Y.Z-web` is cut from `dev`.
2. QA tests its preview. Fixes go to `dev` first, then into the release branch through cherry-pick PRs.
3. QA signs off on a commit. That commit is published, and infra deploys it to production.
4. Brief sanity checks are done on the [production site](https://app.safe.global/).
