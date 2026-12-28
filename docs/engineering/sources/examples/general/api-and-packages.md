# API and Packages

Use these examples when changing component prop surfaces, switching between deep
imports and public entrypoints, or moving config/types between apps and shared
packages.

## API-01 — Drop-in replacements preserve the original prop surface

Source: PR #7500 (RL-20260410-002)

### Avoid

```ts
type SkeletonProps = { height: number; width: number; radius?: number; children?: ReactNode }

export function Skeleton({ height, width, radius = 8, children }: SkeletonProps) {
  const groupShow = useContext(SkeletonGroupContext)
  const show = groupShow ?? !children
  // ...visibility hard-coded from internal state; caller-supplied `show` is ignored.
}
```

### Prefer

```ts
type SkeletonProps = {
  height: number
  width: number
  radius?: number
  show?: boolean // honoured for parity with the previous implementation
  children?: ReactNode
}

export function Skeleton({ height, width, radius = 8, show, children }: SkeletonProps) {
  const groupShow = useContext(SkeletonGroupContext)
  const resolvedShow = show ?? groupShow ?? !children
  // ...resolvedShow drives visibility, so existing call sites keep working.
}
```

### Why

The replacement kept the export name but stopped reading the caller-supplied
`show` prop, so every screen that passed `show={false}` or `show` silently
changed behavior. A drop-in must accept and honor the props the previous
implementation supported, otherwise call sites regress without any compiler
signal.

## API-01 — A replacement keeps the original's failure behaviour

Source: PR #9054 (RL-20261102-002)

### Avoid

```tsx
const LazyComponent = lazy(() => loader().then((loaded) => ('default' in loaded ? loaded : { default: loaded })))
```

### Prefer

```tsx
const LazyComponent = lazy(() =>
  loader()
    .then((loaded) => ('default' in loaded ? loaded : { default: loaded }))
    .catch((error: unknown) => {
      logError(Errors._906, error)
      return { default: (() => null) as ComponentType<P> }
    }),
)
```

### Why

`next/dynamic` kept a failed chunk load in state and rendered nothing. A bare `lazy` throws it to the nearest error boundary, which for most call sites is the app root, so one failed request replaced every page with the error screen.

## API-03 — Import from package public entrypoints, not deep dist paths

Source: PR #7617 (RL-20260415-008)

### Avoid

```ts
import { generatePreValidatedSignature } from '@safe-global/protocol-kit/dist/src/utils/signatures'
import EthSafeTransaction from '@safe-global/protocol-kit/dist/src/utils/transactions/SafeTransaction'
import { encodeMultiSendData } from '@safe-global/protocol-kit/dist/src/utils/transactions/utils'
import { ZERO_ADDRESS } from '@safe-global/protocol-kit/dist/src/utils/constants'
```

### Prefer

```ts
import { EthSafeTransaction, encodeMultiSendData, generatePreValidatedSignature } from '@safe-global/protocol-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/constants'
```

### Why

Reaching into `dist/src/...` ties the consumer to a package's internal layout
and breaks on every refactor or version bump. Importing from the public
entrypoint is what the package author commits to. Collapsing same-package
imports into one statement also avoids quirks like the duplicated `utils/utils`
segment that appears when the deep path mirrors the shared workspace name.

## PKG-01 — Do not duplicate shared package config in app source

Source: PR #7617 (RL-20260415-007)

### Avoid

```ts
// apps/web/src/config/chains.ts — a near-copy of packages/utils/src/config/chains.ts
export const chains = {
  ethereum: '1',
  polygon: '137',
  // ...slightly out of sync: missing the entry the shared file added last week.
}
```

### Prefer

```ts
// apps/web/src/config/chains.ts
export { chains } from '@safe-global/utils/config/chains'
```

### Why

Two parallel copies of the same config drift the moment one side is updated and
the other isn't, and the diff is invisible at review time because each file
looks self-consistent. Re-export from the shared package so there is exactly
one source of truth, and the type system propagates additions or removals to
every consumer.

## TEST-03 — Delegate hooks to the shared util instead of redeclaring the mapping

Source: PR #7439 (RL-20260317-003)

### Avoid

```ts
// apps/web/src/hooks/useNativeTokenDisplay.ts
export const useNativeTokenDisplay = (): NativeTokenDisplay => {
  const hideNativeToken = useHasFeature(FEATURES.HIDE_NATIVE_TOKEN) === true
  // duplicates SHOW_ALL / HIDE_NATIVE shape from packages/utils
  return hideNativeToken ? HIDE_NATIVE : SHOW_ALL
}
```

### Prefer

```ts
// apps/web/src/hooks/useNativeTokenDisplay.ts
import { getNativeTokenDisplay, NATIVE_TOKEN_DISPLAY_DEFAULT, type NativeTokenDisplay } from '@safe-global/utils'

export const useNativeTokenDisplay = (): NativeTokenDisplay => {
  const chain = useCurrentChain()
  return chain ? getNativeTokenDisplay(chain) : NATIVE_TOKEN_DISPLAY_DEFAULT
}
```

### Why

Re-declaring the capability shape in two places lets them drift the moment a new flag is added. The hook becomes a thin React adapter over the pure utility, which is testable independently.

## CI-01 — Same-repo guard for pull_request_target workflows

Source: PR #7396 (RL-20260318-008)

### Avoid

```ts
if: >-
  github.event.pull_request.merged == true ||
  (github.event.action == 'closed' && startsWith(github.event.pull_request.head.ref, 'release'))
```

### Prefer

```ts
if: >-
  github.event.pull_request.merged == true ||
  (github.event.action == 'closed' &&
   startsWith(github.event.pull_request.head.ref, 'release') &&
   github.event.pull_request.head.repo.full_name == github.repository)
```

### Why

`pull_request_target` runs with the base repo's secrets and write permissions. Without the same-repo check, a fork can open a PR with a `release/*` branch name and a malicious close to trigger the privileged job.

## OBS-01 — Use the shared analytics param key

Source: PR #7388 (RL-20260319-001)

### Avoid

```ts
trackEvent(SPACE_EVENTS.SPACES_SIWE_FAILURE, {
  failure_reason: error instanceof Error ? error.message : String(error),
})
```

### Prefer

```ts
trackEvent(SPACE_EVENTS.SPACES_SIWE_FAILURE, {
  [MixpanelEventParams.FAILURE_REASON]: error instanceof Error ? error.message : String(error),
})
```

### Why

Free-form keys split a single dimension across multiple property names in Mixpanel; using the shared enum keeps a stable schema for downstream queries.

## CODE-01 — Compare severities through a named helper

Source: PR #7360 (RL-20260318-011)

### Avoid

```ts
const hasCriticalDeadlock =
  !!deadlockSeverity && SEVERITY_PRIORITY[deadlockSeverity] <= SEVERITY_PRIORITY[Severity.CRITICAL]
```

### Prefer

```ts
const hasCriticalDeadlock = isSeverityHigherOrEqual(deadlockSeverity, Severity.CRITICAL)
const hasCriticalThreat = isSeverityHigherOrEqual(threatSeverity, Severity.CRITICAL)
```

### Why

The numeric comparison is non-obvious (lower number = higher severity), and inlining it in every branch invites subtle off-by-one mistakes. A named helper makes the intent explicit and reusable across the related signals.

## Treat AUTO_GENERATED clients as derived output

Source: PR (RL-20260219-001)

### Avoid

```ts
// packages/store/src/gateway/AUTO_GENERATED/spaces.ts (hand-edited)
export type GetSpaceResponse = {
  id: number
  name: string
  members: MemberDto[]
  safeCount: number // added by hand without updating schema.json
}
```

### Prefer

```ts
// packages/store/scripts/api-schema/schema.json — update first, then run
//   yarn workspace @safe-global/store build:dev
// AUTO_GENERATED files are derived output and must not be edited directly.
// Consumers should also fall back when the field is optional in the contract:
const numberOfAccounts = space.safeCount ?? 0
```

### Why

Hand-edited generated types vanish on the next codegen run, breaking every consumer that depended on the synthetic field. Update the source schema, regenerate, and guard fields that are still optional in the contract.

## Close over hook deps instead of threading 6 args

Source: PR #7389 (RL-20260311-005)

### Avoid

```ts
const { trustedSafeItems, ownedSafeItems } = useMemo(() => {
  const buildItem = (chainId: string, address: string) =>
    _buildSafeItem(chainId, address, walletAddress, allAdded, allOwned, allUndeployed, allVisitedSafes, allSafeNames)
  // ...uses buildItem
}, [walletAddress, allAdded, allOwned, allUndeployed, allVisitedSafes, allSafeNames])
```

### Prefer

```ts
const buildItem = useCallback(
  (chainId: string, address: string) =>
    _buildSafeItem(chainId, address, {
      walletAddress,
      allAdded,
      allOwned,
      allUndeployed,
      allVisitedSafes,
      allSafeNames,
    }),
  [walletAddress, allAdded, allOwned, allUndeployed, allVisitedSafes, allSafeNames],
)
// Or move _buildSafeItem to take a single SafeItemDeps object so call sites read as buildItem(chainId, address).
```

### Why

Reviewer flagged six positional args as a refactor smell. The signature obscures which inputs are shared scope vs which actually vary per Safe.

## Hoist regex literals out of loops

Source: PR #7412 (RL-20260312-007)

### Avoid

```ts
const parts = restBytes.split(/(0{18,})/)
for (let i = 0; i < parts.length; i++) {
  const part = parts[i]
  if (!part) continue
  if (/^0+$/.test(part) && part.length >= 18) {
    dimmedZeroes.push(<span className={css.zeroes} key={i}>{part}</span>)
  } else {
    dimmedZeroes.push(<span key={i}>{part}</span>)
  }
}
```

### Prefer

```ts
const ZEROES_ONLY_RE = /^0+$/
const parts = restBytes.split(/(0{18,})/)
for (let i = 0; i < parts.length; i++) {
  const part = parts[i]
  if (!part) continue
  const isDimmed = ZEROES_ONLY_RE.test(part) && part.length >= 18
  dimmedZeroes.push(
    <span className={isDimmed ? css.zeroes : undefined} key={i}>{part}</span>,
  )
}
```

### Why

Allocating the regex once and collapsing the two near-identical JSX branches removes per-iteration allocations on a hot rendering path that previously caused recursion-style stack growth.

## CI-04 — Grant per-job contents read under empty workflow permissions

Source: PR #7918 (RL-20260526-001)

### Avoid

```yaml
permissions: {} # least privilege at workflow level

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4 # fails: no contents:read inherited
```

### Prefer

```yaml
permissions: {}

jobs:
  lint:
    runs-on: ubuntu-latest
    permissions:
      contents: read # restore the minimal scope checkout needs
    steps:
      - uses: actions/checkout@v4
```

### Why

A top-level `permissions: {}` removes the inherited `contents: read` scope, so every job that runs `actions/checkout` fails with an insufficient-token-scope error until it re-declares the minimal permission. Add an explicit `permissions:` block (including `contents: read`) to each checkout job rather than widening the workflow-level scope back up.

## CODE-05 — Return early from guard branches

Source: PR #8759 (RL-20260929-001)

### Avoid

```ts
if (step === 'select') {
  if (itemsToName.length > 0) {
    setStep('name')
    return
  }
} else if (!hasAllNames(data.names, itemsToName)) {
  return
}
submit(data)
```

### Prefer

```ts
if (step === 'name' && !hasAllNames(data.names, itemsToName)) return

if (step === 'select' && itemsToName.length > 0) {
  setStep('name')
  return
}

submit(data)
```

### Why

Guards that only stop or redirect the submit read as flat early returns; nesting them in if/else makes the reader track which branch falls through to the main path.

## OBS-01 — Track an impression once and only when shown

Source: PR #8905 (RL-20261007-001)

### Avoid

```tsx
const Banner = ({ location }: Props) => {
  useEffect(() => {
    trackEvent(EVENTS.BANNER_VIEWED, { [Params.LOCATION]: location })
  }, [location])
  // ...
}
```

### Prefer

```tsx
const Banner = ({ location, isShown }: Props) => {
  const hasTrackedView = useRef(false)
  useEffect(() => {
    if (!isShown || hasTrackedView.current) return
    hasTrackedView.current = true
    trackEvent(EVENTS.BANNER_VIEWED, { [Params.LOCATION]: location })
  }, [isShown, location])
  // ...
}
```

### Why

A mount effect re-fires when its deps change and also runs while a parent keeps the UI mounted but hidden, which inflates reach and lowers click-through. The ref limits each mount to one event, and the visibility flag ties it to a real impression.

## OBS-01 — Take event properties from the call that fires it

Source: PR #9020 (RL-20261013-003)

### Avoid

```ts
// Every caller has to remember this before it starts a checkout
dispatch(checkoutEntrySet(entry))
void checkout(paymentLinkId)

// Listener on the checkout request
trackEvent(EVENTS.CHECKOUT_STARTED, { ...plan, ...getState().checkoutEntry })
```

### Prefer

```ts
const startCheckout = useCallback(
  async (paymentLinkId: string, props: CheckoutProps) => {
    const result = await trigger({ spaceId, paymentLinkId, returnUrl })
    if (!result.data) return
    trackEvent(EVENTS.CHECKOUT_STARTED, props)
    navigateTo(result.data.url)
  },
  [spaceId, returnUrl, trigger],
)
```

### Why

Nothing enforces the dispatch, so a caller that skips it sends the previous checkout's entry point, and the slice is never cleared. Passing the properties into the call that fires the event adds no global state and sends the event only after the request succeeds. The PR dropped the property instead, because the funnel reads the entry point from its first step; either way, no global slice.

## SEC-06 — Keep only values known to be safe

Source: PR #9250 (RL-20261021-001)

### Avoid

```ts
// Wallet and RPC error codes are short identifiers (4001, ACTION_REJECTED), so they carry no secrets
const ERROR_CODE_RE = /^[A-Za-z0-9_]{1,64}$/
```

### Prefer

```ts
// EIP-1193 and JSON-RPC codes are safe integers, which cannot hold a secret; any other code could
const safeIntegerCode = (thrown: unknown): number | undefined => {
  if (typeof thrown !== 'object' || thrown === null || Array.isArray(thrown)) return undefined

  const { code } = thrown as { code?: unknown }
  return typeof code === 'number' && Number.isSafeInteger(code) ? code : undefined
}
```

### Why

An unprefixed 64-character hex private key matches the pattern and would be copied into the error message that reaches logs. Keeping only the one shape that cannot carry a secret leaves nothing for an unexpected value to slip through.

## CI-05 — Match a renamed file's old path too

Source: PR #9412 (RL-20261029-001)

### Avoid

```bash
files=$(gh api --paginate "repos/$GITHUB_REPOSITORY/pulls/$PR_NUMBER/files" --jq '.[].filename')
```

### Prefer

```bash
files=$(gh api --paginate "repos/$GITHUB_REPOSITORY/pulls/$PR_NUMBER/files" \
  --jq '.[] | .filename, (.previous_filename // empty)')
```

### Why

A PR that only moves a file out of a covered path otherwise reads as irrelevant, skips the build and the tests, and the required result check passes.

## CI-06 — Restore prefix cache keys on pull requests only

Source: PR #9451, #9452 (RL-20261029-003)

### Avoid

```yaml
restore-keys: ${{ runner.os }}-nextjs-${{ hashFiles('yarn.lock') }}-
```

### Prefer

```yaml
restore-keys: ${{ github.event_name == 'pull_request' && format('{0}-{1}-nextjs-{2}-', runner.os, runner.arch, hashFiles('yarn.lock', 'apps/web/package.json')) || '' }}
# jobs that deploy or hold publish credentials
cache: ${{ github.event_name == 'pull_request' }}
```

### Why

A prefix fallback restores the newest entry under the prefix, so anyone who can write that cache scope can feed the deploy build. Builds on `dev` and `main` take an exact key or no cache.

## CODE-05 — Key type guards on the discriminant

Source: PR #9290 (RL-20261027-005)

### Avoid

```ts
type AllowlistDto = PolicyDto & { enforcement: Extract<PolicyDto['enforcement'], { via: 'guard' }> }
const isAllowlistData = (data: PolicyDto['data']): data is Erc20TransferData => 'tokenAddress' in data
```

### Prefer

```ts
type AllowlistDto = PolicyDto & { type: Extract<PolicyDto['type'], 'erc20-transfer' | 'native-transfer'> }
```

### Why

Other guard-based policies share the enforcement shape, and any later policy with a `tokenAddress` field passes the presence check. Naming the accepted `type` members keeps new kinds out.

## CI-01 — Give releases their own concurrency group

Source: PR #9598 (RL-20261109-002)

### Avoid

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```

### Prefer

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.event_name == 'workflow_dispatch' && 'release' || github.ref }}
  cancel-in-progress: ${{ github.event_name != 'workflow_dispatch' }}
```

### Why

A release dispatched on `dev` and a staging push to `dev` share the ref, so a merge during a release cancels it after the tag push and before the GitHub release.

## CI-02 — Release only from the release branch

Source: PR #9598 (RL-20261109-001)

### Avoid

```yaml
prepare-release:
  if: github.event_name == 'workflow_dispatch' && inputs.release
```

### Prefer

```yaml
prepare-release:
  if: github.event_name == 'workflow_dispatch' && inputs.release && github.ref == 'refs/heads/dev'
```

### Why

The dispatch form lets anyone pick any branch, so without the ref guard a wrong pick tags, publishes and promotes unmerged code.

## CI-07 — Repeat shared entries in every block that sets the rule

Source: PR #9742, #9744, #9765 (RL-20261118-004)

### Avoid

```js
{ files: ['src/**'], rules: { 'no-restricted-syntax': ['error', ...boundaryRules] } },
// replaces the options above for tests, so a test may cross the boundary
{ files: ['**/*.test.*'], rules: { 'no-restricted-syntax': ['error', ...testRules] } },
```

### Prefer

```js
{ files: ['src/**'], rules: { 'no-restricted-syntax': ['error', ...boundaryRules] } },
{ files: ['**/*.test.*'], rules: { 'no-restricted-syntax': ['error', ...testRules, ...boundaryRules] } },
// boundaryRules also holds an ImportExpression selector: no-restricted-imports ignores import()
```

### Why

Flat config does not merge the options of one rule across blocks; the last matching block wins. A probe file per import form shows the gap at once, while a clean lint run does not.

## SEC-06 — Report what could not be verified

Source: PR #9737 (RL-20261211-006)

### Avoid

```ts
const calls = tryDecodeBatch(tx.data)
if (!calls) return undefined // the signer sees no warning
```

### Prefer

```ts
const calls = tryDecodeBatch(tx.data)
if (!calls) return couldNotVerifyWarning
```

### Why

The signer reads silence as safe. A check that cannot read its input has no result, and has to say so.
