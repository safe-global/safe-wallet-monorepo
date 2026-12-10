# Releasing the web app

Each web release has its own branch, `release/X.Y.Z-web`, cut from `dev`. Fixes go into it through cherry-pick PRs, and production gets the exact commit that QA signed off. Nothing merges into `main`, and nothing merges back into `dev`. This is the [branch for release](https://trunkbaseddevelopment.com/branch-for-release/) model.

Mobile, tx-builder and drain-safe release on their own, and none of this blocks them.

## Rules for everyone

- **Merged to `dev` means it ships at the next cut.** Put unfinished work behind a feature flag.
- **Fix on `dev` first,** then open the cherry-pick PR into the release branch.
- **QA signs off on a commit.** Step 3 publishes that commit, and only if it is still the branch head.

The release has three workflows, in this order in **Actions**:

1. **Web release 1: Start** cuts the branch. You run it.
2. **Web release 2: Test (automatic)** tests and deploys the preview. Every push to the branch starts it.
3. **Web release 3: Publish** publishes the signed-off commit. You run it, and a web team member approves it.

## 1. Cut the release

1. Go to **Actions → Web release 1: Start**.
2. Keep **Use workflow from** on `dev`, choose `regular`, and run it.

Everybody with write access to the repository can cut a release.

The workflow takes the next minor version after the highest `web-v*` tag or `release/*-web` branch. It creates `release/X.Y.Z-web` from the `dev` head and starts step 2 on it. It creates the Linear "Wallet" release with a link to the preview, moves it to Code Freeze and posts in Slack.

## 2. Tests and the preview

The cut and every later push to the release branch start **Web release 2: Test (automatic)**:

- lint, Prettier, type-check and unused exports;
- unit tests;
- the isolated E2E suite against the service versions that production runs;
- the preview deploy at `https://release-X-Y-Z-web--walletweb.review.5afe.dev`.

When it finishes, it posts the result, the commit and the preview link in Slack. If a check fails but the preview deployed, the message still links the preview, so QA can start while the team decides how to handle the failure. The preview footer shows the version and the commit.

## 3. QA and fixes

QA records each bug as a Linear issue in the release. To fix one:

1. Merge the fix into `dev` with a normal PR.
2. Cherry-pick it onto a short branch from the release branch, and open a PR into `release/X.Y.Z-web`:

   ```bash
   git fetch origin
   git switch -c fix/<name> origin/release/X.Y.Z-web
   git cherry-pick <commit on dev>
   git push -u origin fix/<name>
   ```

3. The PR needs one approval and a squash merge. The merge starts step 2 again.

PRs into a release branch run E2E against the production service versions.

## 4. Sign-off

When QA agrees, they write the approved commit in the Linear release. They copy it from the preview footer.

## 5. Release

1. Go to **Actions → Web release 3: Publish**.
2. Set **Use workflow from** to `release/X.Y.Z-web`, enter the commit from the sign-off and run it. The commit can be its hash or its GitHub commit URL.

A first job, with no secrets, checks four things:

- the branch has the form `release/X.Y.Z-web`;
- the commit is the branch head;
- the tag `web-vX.Y.Z` does not exist, or it points to the same commit and its GitHub release is still a draft (a re-run);
- step 2 passed for this commit on this branch.

Then the workflow builds the commit for production and attests the archive in a separate job. Neither job has the release secrets. After that, the publish job waits for a member of the web team to approve it. The workflow posts the run link in Slack: open the run, then **Review deployments → Approve and deploy**. Only then does it create the signed tag and the GitHub release (generated notes), uploads the files of the attested archive to S3 and starts the Docker image build. A last job, again without the release secrets, completes the Linear release, hands the build to infra and posts in Slack.

If someone merged into the branch after the sign-off, the check fails. The publish job checks this again after the approval, because the approval can come much later. QA then tests the new head and signs off again. A commit cannot be removed from a release branch: if it is not needed, revert it with a PR, and QA signs off on that new head.

For a first run, or when in doubt, use **dry_run**: it builds and attests only, and skips the publish job.

### Running it again

If the publish job failed, re-run the failed jobs. It reuses the build, the tag and the draft release. When the GitHub release is published, step 3 refuses the version, so infra never gets the same release twice.

## Hotfix

1. Fix the bug on `dev`.
2. Run **Web release 1: Start** from `dev` with `hotfix`. Leave **base_tag** empty to fix the highest tag, or enter an older one, for example `web-v1.108.0`. The workflow creates `release/X.Y.(Z+1)-web` from that tag, so the hotfix holds what is in production and nothing else.
3. Open the cherry-pick PR into the hotfix branch.
4. QA tests and signs off on a commit.
5. Run **Web release 3: Publish** on the hotfix branch with that commit.

A hotfix of an older line does not move "Latest" on GitHub or the Docker `:latest` tag.

A hotfix branch runs the workflows of its tag. If a workflow fix landed on `dev` since that tag, cherry-pick it into the hotfix branch first.

A tag that is older than this procedure has none of its workflows, so step 1 cannot start step 2 on the hotfix branch. Make the first cherry-pick PR the commit that introduced this procedure on `dev`. Its merge starts step 2, and the hotfix continues as above.

If a regular release is in QA at the same time, check that its branch has the fix. If it was cut after the fix landed on `dev`, it has it. If not, it needs its own cherry-pick PR.

## After a release

The enterprise rules forbid the deletion of branches under `release/`, so the branch stays. Step 3 refuses it, because its GitHub release is published. A later fix needs a hotfix branch.

## Versions

The branch name carries the version. The build writes it into `apps/web/package.json` while it runs, and nobody commits it. On `dev` and in PR previews, the app shows the number in `package.json` and the commit in the footer.

The list of releases is the list of tags: the Releases page, or `git tag --list 'web-v*' --sort=-v:refname`.

To repair a Linear release by hand, run **Linear Release (Web)** with the version.
