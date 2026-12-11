# Environments

| Env        | URL                                                     | Purpose                     | How it's deployed                                                                   | Backend env    |
| ---------- | ------------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------- | -------------- |
| local      | http://localhost:3000/app                               | local development           | `yarn start`                                                                        | staging        |
| PRs        | `https://<PR_NAME>--walletweb.review.5afe.dev/`         | peer review & feature QA    | for all PRs on push                                                                 | staging        |
| dev        | https://safe-wallet-web.dev.5afe.dev/                   | preview of all WIP features | on push to the `dev` branch                                                         | staging        |
| release    | `https://release-X-Y-Z-web--walletweb.review.5afe.dev/` | QA of a release             | on push to the `release/X.Y.Z-web` branch                                           | staging        |
| production | https://app.safe.global/                                | live app                    | published from a release branch (see the [release procedure](release-procedure.md)) | **production** |

Builds other than production use the staging backend. The **Use prod CGW** switch in the sidebar footer changes them to the production backend, for example to test all chains.

A PR merges to `dev` after QA approves its preview. Release steps: [release procedure](release-procedure.md).
