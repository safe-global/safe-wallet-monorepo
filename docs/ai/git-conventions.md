# Git, commit, and PR conventions

Read this before committing, pushing, opening a PR, or reviewing one.

## Citing the PR

- **Every reference to the PR under review is a markdown link to the exact lines** — code, test names, comments, the PR description, commit messages.
- Use a permalink to the head commit with a line range: `https://github.com/<owner>/<repo>/blob/<head-sha>/<path>#L<from>-L<to>`. A link into the PR's Files tab breaks after new commits. Link a commit by its own SHA URL.
- One link per place, not one link for the group: a claim that covers four sites gets four links.

## Commits

- **Pre-commit hooks (Husky):** **pre-commit** runs `lint-staged` (**formatter only — no type-check at commit time**).
- **Commit messages** use [semantic commit messages](https://www.conventionalcommits.org/en/v1.0.0/) as described in [CONTRIBUTING.md](../../CONTRIBUTING.md).
- **CI/CD changes always use `chore:`** — CI, workflows, build configs (not `feat:` or `fix:`).
- **Test changes always use `tests:`** — changes in unit or e2e tests (not `feat:` or `fix:`).

## Before you open a PR

1. A scoped verify pass on the current head, started after your last edit (see the Fast Feedback Loop in [AGENTS.md](../../AGENTS.md)).
2. A test for every behavior change ([TESTING.md](../../apps/web/docs/TESTING.md) for web).
3. The regression checklist lines ready for the PR template (see Pull requests below).
4. Every line of guidance that the change made false is corrected or deleted (`AGENTS.md`, README, docs). Add no description of the change: see "Documentation is tech debt too" in [AGENTS.md](../../AGENTS.md).
5. A self-review of the diff against AGENTS.md: run `/safe-code-review` if you have the safe-engineering plugin, otherwise re-read the diff yourself.
6. No secrets, real user addresses or private links (Slack, Notion, Linear, Google Docs) anywhere in the diff.
7. A diagram or screenshot for the Visual summary.

## Pull requests

- **Fill the GitHub PR template completely.** [.github/PULL_REQUEST_TEMPLATE.md](../../.github/PULL_REQUEST_TEMPLATE.md) owns the section skeleton — every PR uses its structure, no sections skipped, and all checks must pass. How to fill each section:
  - **What it solves** — link the issue or ticket (`Resolves #<n>` / the Linear ID), one sentence on the user-visible problem.
  - **How this PR fixes it** — the approach and any non-obvious decision, a few sentences; not a file-by-file diff narration.
  - **How to test it** — concrete steps a reviewer can follow, starting from which Safe/chain/state to use.
  - **Affected flows / Blast radius / Risks — not checked** — carry these over from the pre-implementation regression checklist ([regression-checklist.md](regression-checklist.md)); do not re-derive them from the diff.
  - **Checklist** — tick honestly; an unticked box with a reason beats a false tick.
- **Visual summary is required for AI-authored PRs.** Every AI-authored PR must include a visual in the `## Visual summary` section — mandatory, not optional:
  - **Architecture/logic changes** → Mermaid diagram (flowchart, sequence, or class diagram) showing what changed — GitHub renders mermaid natively
  - **UI changes** → Screenshot of the result (use Chrome DevTools MCP if the app is running, or describe how to capture manually)
  - **Both** if the PR includes UI + logic changes
