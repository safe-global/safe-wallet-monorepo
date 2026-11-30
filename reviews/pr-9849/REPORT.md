# Code review: safe-global/safe-wallet-monorepo#9849 (recipient allowlist, WA-4199)

Reviewed at `edbc379` (base `c653233`): 330 files, +20,793 / −3,932, split into 15 units.
Two later commits, `ed60ccaf5` and `60ddadf`, were checked against the findings: they fix 2 findings and mostly fix 1 more.

## Verdict: Request changes (61 / 100)

Nothing blocks the merge. No finding is P0, P1 or P2 after adjudication.
The score is low because of volume, not severity. There are 229 findings at confidence 40 or more, nearly all Low risk:

- most are missing or weak tests;
- then convention and duplication issues.

Only 2 findings were adjudicated, the two that came in as P2 candidates. The other 227 are scored at full weight without anyone arguing against them, so each one is a reviewer's claim, not a verdict.

| Area | Score | Main findings |
|---|---|---|
| Security | 94 | 2 Low (1 confirmed) |
| Bugs | 50 | 1 Medium, 14 Low |
| Regression | 97 | 1 Low |
| Testing | 0 | 15 Medium, 64 Low |
| Architecture | 70 | 10 Low |
| Performance | 89 | 1 Medium, 1 Low |
| DRY | 43 | 19 Low |
| KISS | 70 | 10 Low |
| Conventions | 0 | 37 Low |

The weighted average is 61. No gate applies, because no finding is confirmed High or Critical.
The scoring rule deducts 3 points per Low finding and only merges a finding when the same issue appears in several files. Thirty-plus separate Low findings therefore take a category to 0. Testing and Conventions are at 0 for that reason, not because of one serious problem.

## P0–P2

None after adjudication. Two findings came in as P2 candidates. Each was checked by two agents: one tried to prove it, the other tried to defeat it.

### SEC-001: confirm screen labels a queued call "SafePolicyGuard" by selector alone
**Contested, confidence 35, moved to Unconfirmed observations.** This finding was posted on the PR this morning as P2.
`apps/web/src/features/policy-guard/public/services/policyGuardEncoders.ts:16-27`. Display: `AllowlistSetupActions.tsx:229-242`.

- **Validator: PARTIAL.** The path exists: `PendingAllowlistDetails` → `ReviewQueuedAllowlist` (generic decoder off) → `AllowlistTransactionCalls` → `AllowlistSetupActions`. The row forces the "SafePolicyGuard" name and hides the `to` text, because `SrcEthHashInfo` with `onlyName` shows no address. It never shows the operation of MultiSend inner calls. `DelegateCallWarning` is inactive on this screen.
- **Refuter: WEAKENED.** The collapsed "Transaction details" section still shows the outer To, the raw data and "Operation: 1 (delegate call)" (`Receipt.tsx:177-180`). The flow also only opens for a pending row that the gateway already classified as an allowlist request.
- **Result.** PARTIAL × WEAKENED = CONTESTED, 55 − 20 = 35. Likelihood is corrected to L1 and impact stays I4, which gives Medium risk.
- **Open question for a person:** does the gateway list a queued tx as a pending allowlist change only when its `to` is the real guard? If it does, this cannot be reached. If not, it should be fixed: check `to` against the guard or the Safe address, and require `operation == Call` before showing the trusted label.

### SEC-002: guard address and rule configurations taken from the gateway without a client check
**Guard-address part: confirmed, P3, confidence 55, Low.** Payload part: contested, 20, moved to the appendix.
`ReviewApplyAllowlist.tsx:23`, `useBuildRemoveAllowlistTransaction.ts:73`, `useBuildRemoveGuardTransaction.ts:33`, `mapDelayedGuardRequests.ts:81,128,133`.

- **Guard address (validator PARTIAL, refuter STANDS).** A wrong address from the gateway becomes a plain value-0 call from the Safe to an arbitrary contract. The row still labels that call "Safe Policy Guard". The fix is cheap: `isPolicyGuardOnChain(chainId, to)` already exists.
- **Pre-image configurations (validator PARTIAL, refuter WEAKENED/REFUTED).** Only the drawer shows unchecked gateway configurations. The signing path uses them only when they hash to the root (`policyGuardEncoders.ts:155`); otherwise it decodes the real calldata.

## Top P3s (Medium risk, or backed by several reviewers)

| ID | Where | What | Split |
|---|---|---|---|
| BUG-003 | `SafeShieldDisplay.tsx:45` | Policy refusal never reaches the Safe Shield header status or the "N of M checks" count | #9921 |
| PRF-006 | `Policies/index.tsx:109` | Policies page loads every Space Safe's role and version data to decide one tile | — |
| BUG-032 | `packages/utils/src/utils/date.ts:64` | `formatTimeUntil` drops months: 31+ days reads "less than a minute", 45 days reads "14 days". Found by 5 passes. Latent today, since the longest guard delay is 1 day | #9912 |
| TST-037, TST-061 | `useBuildAllowlistTransaction` and the remove-flow build hooks | The `isStale` guard that stops an in-flight build overwriting a newer one has no test. BUG-003 in u09 argues the overwrite can happen | — |
| TST-089, TST-088 | `packages/utils/.../checkTransaction.ts:35,57` | 3 of 4 "unsupported" guard errors are never decoded in a test. `encodeGuardCheck` is never checked for to, value, data or msgSender | #9921 |
| TST-016, TST-020, TST-058, TST-075 | Policies `index.tsx`, `ReviewQueuedAllowlist`, `ReviewRemoveAllowlist` | Remove, confirm-queued and save-before-submit wiring is untested end to end | — |
| TST-008 | `allowlistConfigurations.ts:181` | A revoke is silently dropped when token address case differs | #9911 |
| BUG-018 | `useSaveBeforeSubmit.ts:40` | A late `onSubmit` after Back moves the flow on and can skip the new review's save | #9920 |
| BUG-015 | `useBuildAllowlistTransaction.ts:78` | Review shows a skeleton forever when the scoped SDK never initialises | — |
| PRF-007 | `useIndexingTxWatcher.ts:62` | Indexing-tx poll has no stop condition, and the pending tx is persisted | — |
| BUG-035, BUG-041 | `SearchPicker.tsx:149,206` | "Select all" and "Retry" can't be reached by keyboard; checkbox nested inside a button | #9917 |
| ARC-002, ARC-003, ARC-010 | policy-guard ↔ spaces | Feature boundary crossed both ways: private imports behind eslint-disable, `jest.requireActual` of private `firstSetupDefaults`, and a type cycle | #9911 |

The full list is in `review-9849-findings.json` (421 findings).

## Counts

| | Main (confidence ≥ 40) | Appendix (< 40) | Total |
|---|---|---|---|
| Findings (P3 and Nit) | 161 | — | — |
| House rules (team rules and repo guides) | 68 | — | — |
| All | 229 | 192 | 421 |

- By priority: P3 243, Nit 178.
- By category (main only): testing 89, DRY 48, conventions 43, bugs 17, KISS 14, architecture 12, performance 3, security 2, regression 1.
- Already posted on the PR: 153, of which 106 are main. New since then: 268, of which 123 are main. None of the new ones are posted.
- Small improvements: the boyscout pass was not run.

## Overlap with the closed split PRs

190 findings sit in files that one of the closed split PRs also touched. By lowest PR number:

- #9915: 73
- #9912: 25
- #9911: 22
- #9921: 20
- #9910: 19
- #9917: 17
- #9920: 6
- #9927: 4
- #9909: 3
- #9916: 1

This is a file-overlap check only. It does not compare the code line by line.

## Dropped as fixed after `edbc379`

- **Remove-guard review stalls with no default fallback handler** (u10 repo guides BUG-r2, u10 team rules BUG-U10-3): fixed by `ed60ccaf5`.
- **PRF-001, a Safe tx built on every keystroke for every Safe:** mostly fixed by `60ddadf`, which now builds the draft only for guarded Safes. It is downgraded to a debounce nit.

## How this ran, and its limits

- **Method.** The Safe engineering plugin's review over 15 units of at most 2,000 lines, 120 reviewer passes in total.
  - Units 01–06 got all 9 category passes, plus repo guides and team rules.
  - Units 07–15 got 6 passes each, a lighter setup the user chose: bugs, testing, conventions, DRY+KISS combined, repo guides, and team rules in one pass.
  - Unit 09 also got a security pass.
- **Coverage gaps.** Units 07–15 had no separate security, regression, architecture or performance pass, so those areas are under-covered there.
- **Confidence floor.** At the user's request, reviewers reported down to confidence 25 instead of 40, with nitpicks. Findings under 40 go in the appendix and do not count in the score.
- **Adjudication.** Only the P2 candidates were adjudicated, 2 of 421 findings. Nothing was proven by running code: the review worktree has no `node_modules`.
- **Rule set.** Team rules came from `docs/engineering/sources/rules.json` on `feat/code-conventions-rules` (78 rules).
- **Time.** About 09:25–09:55 UTC, paused for the usage limit, then 14:15–14:50 UTC. Roughly 65 minutes of run time.
- **Cost.** About 140 reviewer runs, 4 adjudicators and 2 aggregation helpers. Reported subagent usage is about 120k–290k tokens per reviewer, so the rough total is 30M subagent tokens. That is an estimate: I don't have exact billing numbers.
