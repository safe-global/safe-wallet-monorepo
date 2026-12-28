# Feature Boundaries

Use these examples when adding web features or wiring one feature into another.

## feature-public-api

Source: PR #9738, #9742, #9758 (RL-20261118-001)

Use this when one feature needs code from another feature.

Prefer:

```tsx
// features/recovery/public/components/RecoveryList.tsx
const RecoveryList = gatedDynamic(FEATURES.RECOVERY, () => import('../../components/RecoveryList'))
export default RecoveryList

// any consumer: import the one file, mount it without a flag check
import RecoveryList from '@/features/recovery/public/components/RecoveryList'
import type { ScanContext } from '@/features/security/public/types'
```

Avoid:

```ts
import { RecoveryList } from '@/features/recovery' // a barrel ties every importer to every export
import RecoveryList from '@/features/recovery/components/RecoveryList' // private, ungated
import { SCANNERS } from '@/features/security/data/scanners/registry'
```

Why:

Private paths couple consumers to internal folders and skip the flag gate. An
index file that re-exports makes every importer depend on every exported file,
which ties features into one import cycle.

## shared-form-components

Use this when a new dialog repeats an existing form flow with only labels or
mutation details changed.

Prefer:

```tsx
<ContactDialog label="Add private contact" description="Only visible to you" onSubmit={upsertPrivateContact} />
```

Avoid:

```tsx
export const AddPrivateContact = () => {
  // Copied form layout, field state, validation, loading, and error handling
  // from AddContact with only the mutation and label changed.
}
```

Why:

Copying the whole form doubles future validation, loading, and error handling
maintenance for what is really one workflow.

## repeated-style-shape

Use this when several controls repeat the same visual wrapper or a JSX line
collects a long responsive class list.

Prefer:

```tsx
const topbarControlClass = 'relative flex self-stretch items-stretch rounded-lg bg-card shadow-topbar'

return <div className={topbarControlClass}>{children}</div>
```

Avoid:

```tsx
return (
  <div className="relative flex self-stretch items-stretch rounded-lg bg-card shadow-[0px_4px_20px_0px_rgba(0,0,0,0.03)]">
    {children}
  </div>
)
```

Why:

Named structure makes repeated visual decisions easier to keep consistent and
keeps component bodies focused on behavior.

## multichain-compatibility-state

Use this when a UI lists chains where a Safe can be added or acted on.

Prefer:

```ts
const state = useAddNetworkState(safeAddress, deployedChainIds)

if (!state.isFeatureEnabled) return null
if (state.unavailableReason) return <Unavailable reason={state.unavailableReason} />
if (state.loading) return <Spinner />

return <ChainRows networks={state.availableNetworks} />
```

Avoid:

```ts
const availableChains = chains.filter((chain) => !deployedChainIds.includes(chain.chainId))
```

Why:

Naive set differences show chains that may be incompatible with the Safe's
master copy, deployment type, or product feature flags. Users should see the
compatibility result before they click into a broken flow.

## CODE-01 — Fold near-duplicate sign-in buttons into one configurable component

Source: PR #7531 (RL-20260327-006)

### Avoid

```tsx
function EmailSignInButton() {
  const { loginWithRedirect } = useAuthLogin()
  if (!useHasFeature(FEATURES.AUTH)) return null
  const onClick = () => {
    trackEvent(AUTH_EVENTS.EMAIL)
    loginWithRedirect(Connection.Email)
  }
  return (
    <Button startIcon={<EmailIcon />} onClick={onClick} data-testid="email-signin">
      Continue with email
    </Button>
  )
}

function GoogleSignInButton() {
  const { loginWithRedirect } = useAuthLogin()
  if (!useHasFeature(FEATURES.AUTH)) return null
  const onClick = () => {
    trackEvent(AUTH_EVENTS.GOOGLE)
    loginWithRedirect(Connection.Google)
  }
  return (
    <Button startIcon={<GoogleIcon />} onClick={onClick} data-testid="google-signin">
      Continue with Google
    </Button>
  )
}
```

### Prefer

```tsx
type OidcSignInButtonProps = {
  connection: OidcConnection
  label: string
  icon: ReactNode
  analyticsEvent: EventType
  testId: string
}

const OidcSignInButton = ({ connection, label, icon, analyticsEvent, testId }: OidcSignInButtonProps) => {
  const { loginWithRedirect } = useAuthLogin()
  if (!useHasFeature(FEATURES.AUTH)) return null
  const handleClick = () => {
    trackEvent(analyticsEvent)
    loginWithRedirect(connection)
  }
  return (
    <Button fullWidth startIcon={icon} onClick={handleClick} data-testid={testId}>
      {label}
    </Button>
  )
}
```

### Why

Two buttons that differ only in label, icon, connection enum, analytics event,
and test ID duplicate the feature-flag check and login-redirect wiring. Pulling
the differences into props keeps the auth flow in one place and makes it
impossible for the buttons to drift on flag handling or analytics.

## CODE-01 — Extract embedded error boundaries from unrelated UI components

Source: PR #7558 (RL-20260331-006)

### Avoid

```tsx
// inside StatusBadge.tsx
class BadgeErrorBoundary extends React.Component {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) return null
    return this.props.children
  }
}

export function StatusBadge({ children }: Props) {
  return (
    <BadgeErrorBoundary>
      <Badge>{children}</Badge>
    </BadgeErrorBoundary>
  )
}
```

### Prefer

```tsx
// in its own file: components/common/ErrorBoundary.tsx
export class ErrorBoundary extends React.Component {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) return null
    return this.props.children
  }
}

// StatusBadge.tsx imports it
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
export function StatusBadge({ children }: Props) {
  return (
    <ErrorBoundary>
      <Badge>{children}</Badge>
    </ErrorBoundary>
  )
}
```

### Why

An error boundary is a cross-cutting concern — other components will need it
too. Colocating the class inside one specific UI component muddies that
component's responsibility and forces every future consumer to either duplicate
the class or reach into a sibling's file.

## UX-02 — Hide server-backed actions on local-only rows

Source: PR #7654 (RL-20260415-005)

### Avoid

```tsx
{
  rows.map((entry) => (
    <TableRow key={entry.address}>
      <TableCell>{entry.name}</TableCell>
      <TableCell className="text-right">
        {/* Edit/Delete here call the server endpoint and 404 for entry.isLocal rows */}
        <EntryAdminActions entry={entry} />
      </TableCell>
    </TableRow>
  ))
}
```

### Prefer

```tsx
{
  rows.map((entry) => (
    <TableRow key={entry.address}>
      <TableCell>{entry.name}</TableCell>
      <TableCell className="text-right">{!entry.isLocal && <EntryAdminActions entry={entry} />}</TableCell>
    </TableRow>
  ))
}
```

### Why

Admin actions wired to server endpoints have no record to mutate for entries
that only exist in local storage, so Edit/Delete fail silently or with a 404.
Either gate the action on row source or first promote the entry into the
server-side store before exposing the action.

## WEB-04 — Reusable onboarding components must not hard-code Back navigation

Source: PR #7381 (RL-20260410-003)

### Avoid

```tsx
// CreateOnboarding is mounted on /welcome AND /entities/create-entity
export function CreateOnboarding() {
  const router = useRouter()
  return (
    <Button variant="ghost" onClick={() => router.push(AppRoutes.welcome.entities)}>
      Back
    </Button>
  )
}
```

### Prefer

```tsx
export function CreateOnboarding() {
  const router = useRouter()
  // Either use history back …
  const onBack = () => router.back()
  // … or derive the target from the current pathname
  return (
    <Button variant="ghost" onClick={onBack}>
      Back
    </Button>
  )
}
```

### Why

A component reused under multiple routes can't assume one canonical parent.
Hard-coding the Back target sends users from `/entities/create-entity` into
`/welcome`, breaking the navigation contract for users who already have
entities. Use `router.back()` or a pathname-aware target so the control behaves
correctly in every mount point.

## WEB-01 / WEB-04 — Space URL is the active-workspace source of truth

Source: PR #7853 (RL-20260520-001)

### Avoid

Letting helper hooks invent a Space when the URL is missing, then relying on a
later sync effect to repair navigation:

```ts
function useCurrentSpaceId() {
  const querySpaceId = getQuerySpaceId()
  const firstSpaceId = spaces?.[0] ? String(spaces[0].id) : null

  return querySpaceId || firstSpaceId
}

router.push({
  pathname: AppRoutes.home,
  query: { safe: `${chain.shortName}:${address}` },
})
```

### Prefer

Keep the URL as the active-space owner and carry it through Safe-scoped
navigation. If hydration has not completed, do not redirect yet:

```ts
function useCurrentSpaceId() {
  return getQuerySpaceId()
}

if (!isStoreHydrated || !router.isReady) return

router.push({
  pathname: AppRoutes.home,
  query: {
    safe: `${chain.shortName}:${address}`,
    ...(spaceId ? { spaceId } : {}),
  },
})
```

### Why

Falling back to `spaces[0]` made users who switched from one Space to a Safe
route drift into another workspace. Running the sync effect before persisted
auth hydration could also redirect an actually signed-in deep link into the
welcome flow and leave it there because welcome routes are excluded from sync.

## CODE-02 — Move heavy Tailwind class strings into CSS modules

Source: PR #7454 (RL-20260318-003)

### Avoid

```ts
<div className="flex h-full min-h-0 w-full min-w-0 flex-col gap-2 overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--border)]">
```

### Prefer

```ts
// styles.module.css owns the scrollbar/overflow chain, JSX stays readable
<div className={css.scrollableSafesList}>
```

### Why

Inline class strings with arbitrary values and pseudo-element variants are unreviewable and impossible to reuse. Naming the structure in a CSS module makes intent obvious and the rule reusable.

## Consolidate per-element Tailwind into the CSS module class

Source: PR #7429 (RL-20260316-001)

### Avoid

```ts
<AvatarFallback
  className="rounded-md text-primary-foreground text-xs"
  style={{ backgroundColor: getAvatarColor(space.id) }}
/>
```

### Prefer

```ts
<AvatarFallback
  className={cn('text-primary-foreground text-xs', css.spaceSelectorItemAvatarFallback)}
/>
// In .module.css, put rounded-md + the dynamic background-color via a CSS var
// .spaceSelectorItemAvatarFallback { border-radius: var(--radius-md); background: var(--avatar-color); }
```

### Why

Splitting the visual definition between a CSS module class and a sibling Tailwind/inline list re-introduces the divergence the module was meant to remove. Reviewers pushed back on shipping both surfaces side-by-side.

## Theme a static logo via CSS mask, not bundled SVG

Source: PR #7398 (RL-20260312-003)

### Avoid

```ts
import Image from 'next/image'
import SafeLogo from '@/public/images/logo-no-text.svg'

export const SidebarTopBar = () => (
  <Image src={SafeLogo} alt="Safe" width={28} height={28} />
)
```

### Prefer

```ts
// SidebarTopBar.tsx
export const SidebarTopBar = () => (
  <span className={css.safeLogo} aria-label="Safe" role="img" />
)

// SidebarTopBar.module.css
.safeLogo {
  width: 28px;
  height: 28px;
  background-color: currentColor;
  mask: url('/images/logo-no-text.svg') no-repeat center / contain;
  -webkit-mask: url('/images/logo-no-text.svg') no-repeat center / contain;
}
```

### Why

Reviewer flagged a 143 KB main-bundle increase from the bundled SVG. CSS mask keeps the file under `/public`, themable via `currentColor`, with no bundle cost.

## Branch the action, do not duplicate the match

Source: PR #7383 (RL-20260312-004)

### Avoid

```ts
// Spaces routes require SIWE auth → redirect to welcome/spaces
{
  match: ({ isSpacesPath, isSiweAuthenticated }) => isSpacesPath && !isSiweAuthenticated,
  action: () => redirect(AppRoutes.welcome.spaces),
},
{
  match: ({ isSiweAuthenticated }) => !isSiweAuthenticated,
  action: () => redirect(AppRoutes.welcome.index),
},
```

### Prefer

```ts
{
  match: ({ isSiweAuthenticated }) => !isSiweAuthenticated,
  action: ({ isSpacesPath }) =>
    redirect(isSpacesPath ? AppRoutes.welcome.spaces : AppRoutes.welcome.index),
},
```

### Why

The Spaces-specific rule was unreachable in practice — the broader rule already matched first. Collapsing into one rule with a branched action keeps the redirect destination reviewable in one place.

## Hoist derived values out of JSX

Source: PR #7369 (RL-20260310-006)

### Avoid

```ts
return (
  <Avatar className={css.spaceSelectorAvatar}>
    <AvatarFallback
      className={css.spaceSelectorAvatarFallback}
      style={{ backgroundColor: getAvatarColor(selectedSpace.id) }}
    >
      {initial}
    </AvatarFallback>
  </Avatar>
)
```

### Prefer

```ts
const avatarColor = getAvatarColor(selectedSpace.id)
return (
  <Avatar className={css.spaceSelectorAvatar}>
    <AvatarFallback
      className={css.spaceSelectorAvatarFallback}
      style={{ backgroundColor: avatarColor }}
    >
      {initial}
    </AvatarFallback>
  </Avatar>
)
```

### Why

Reviewer asked to move the derivation outside the render layer. Even when cheap, inlining hides dependencies from reviewers and keeps reusable values trapped inside JSX.

## Place feature subfolders next to their consumers

Source: PR (RL-20260309-001)

### Avoid

```ts
// useCaptchaToken.ts at src/hooks/useCaptchaToken.ts
// captchaHeadersInit.ts at src/services/captchaHeadersInit.ts
// Captcha/index.tsx imports both from far away
```

### Prefer

```ts
// All co-located inside the feature folder:
//   src/components/common/Captcha/
//     CaptchaProvider.tsx
//     useCaptchaToken.ts
//     captchaHeadersInit.ts
//     index.tsx -> export { CaptchaProvider }
import { useCaptchaToken } from './useCaptchaToken'
import { resolveCaptchaReady, sharedTokenRef } from './captchaHeadersInit'
```

### Why

The hook and headers init are only used by CaptchaProvider; keeping them in the Captcha folder makes the feature self-contained and easy to delete or move.

## Use relative imports inside a feature; export only the public surface

Source: PR #9738, #9742 (RL-20261118-001), earlier (RL-20260309-005)

### Avoid

```ts
// features/swap/public/constants.ts
export { WIDGET_URL } from '../components/FallbackWidget' // a re-export, and it pulls in the heavy module

// features/batching/components/BatchIndicator/index.tsx
import { useDraftBatch } from '@/features/batching/hooks/useDraftBatch' // alias to its own feature
```

### Prefer

```ts
// features/swap/public/constants.ts: the constant lives here, the widget imports it
export const WIDGET_URL = 'https://widget.example/swap'

// features/swap/components/FallbackWidget/index.tsx
import { WIDGET_URL } from '../../public/constants'

// features/batching/components/BatchIndicator/index.tsx
import { useDraftBatch } from '../../hooks/useDraftBatch'
```

### Why

What a public file imports at its top level loads for every importer, so a constant that sits in a heavy component drags that component into the analytics or boot code that reads it. Relative paths inside the feature keep the private and the public side apart.

## Validate Safe App URLs before postMessage origin checks

Source: PR (RL-20260220-001)

### Avoid

```ts
const initCommunicator = (iframeRef, app?: SafeAppData) => {
  communicatorInstance = new AppCommunicator(iframeRef, {
    allowedOrigin: new URL(app?.url ?? '').origin,
  })
}

function isValidMessage(msg) {
  if (msg.data?.isCookieEnabled) return true
  return originMatches(msg) && sentFromIframe(msg)
}
```

### Prefer

```ts
const initCommunicator = (iframeRef, app: SafeAppData) => {
  let allowedOrigin: string
  try {
    allowedOrigin = new URL(app.url).origin
  } catch (error) {
    console.error('Invalid Safe App URL', error)
    return
  }
  communicatorInstance = new AppCommunicator(iframeRef, { allowedOrigin })
}

function isValidMessage(msg) {
  return originMatches(msg) && sentFromIframe(msg)
}
```

### Why

Early-return bypasses on payload shape let any cross-origin sender opt out of origin checks. Untyped URL parsing crashes the effect for Safe Apps with malformed URLs. Validate before constructing origin and gate every message on origin+source.

## Sibling files inside a feature use relative imports

Source: PR #9758 (RL-20261118-001), earlier (RL-20260220-002)

### Avoid

```tsx
// features/spaces/components/Dashboard/index.tsx: the page is already lazy behind public/
const PendingWidget = dynamic(() => import('./PendingWidget'))
import MembersList from '@/features/spaces/public/components/MembersList' // its own lazy wrapper
```

### Prefer

```tsx
import PendingWidget from './PendingWidget'
import MembersList from '../MembersList'
```

### Why

The public wrapper already loads the private code as one chunk. A second lazy boundary inside it renders an empty slot first, needs workarounds in tests, and adds nothing.

## Prefix-match pathname against route, not the reverse

Source: PR (RL-20260217-002)

### Avoid

```ts
isPublicRoute: PUBLIC_ROUTES.some((route) => route.startsWith(pathname))
// matches '/w' as public because '/welcome'.startsWith('/w') is true
```

### Prefer

```ts
isPublicRoute: PUBLIC_ROUTES.some((route) => pathname === route || pathname.startsWith(route + '/'))
```

### Why

Route prefixes describe a hierarchy where pathname is the (possibly nested) child. Inverting the direction lets short / partial pathnames satisfy any longer route, breaking redirect logic.

## Disable link-rendered buttons with aria-disabled

Source: PR #8014 (RL-20260605-002)

### Avoid

```ts
const buttonVariants = cva('... disabled:cursor-not-allowed disabled:opacity-50')
// <Button render={<a href={url} />} disabled /> still navigates
```

### Prefer

```ts
const buttonVariants = cva(
  '... disabled:cursor-not-allowed disabled:opacity-50 ' +
    'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
)
```

### Why

Anchors ignore the `disabled` attribute, so a button rendered as a link looks disabled but still navigates unless `aria-disabled` blocks pointer events.

## A11Y-01 — Name repeated controls after their item

Source: PR #8611, #8735 (RL-20260929-003)

### Avoid

```tsx
getRowAriaLabel: ({ item }) => `Open ${item.type} details`

<Button variant="outline" onClick={onClick}>
  Set policy
</Button>
```

### Prefer

```tsx
getRowAriaLabel: ({ item }) => `Open ${getItemLabel(item)} for ${shortenAddress(item.address)}`

<Button variant="outline" onClick={onClick} aria-label={`Set policy for ${title}`}>
  Set policy
</Button>
```

### Why

A screen reader that lists controls by name cannot tell apart rows or tiles that all announce the same text. Put the item into the accessible name of every repeated control or indicator.

## A11Y-01 — Put interactive hover content in a Popover

Source: PR #9173 (RL-20261028-003)

### Avoid

```tsx
<Tooltip>
  <TooltipTrigger type="button">{name}</TooltipTrigger>
  <TooltipContent>
    <PeerAddress address={address} explorerLink={link} />
  </TooltipContent>
</Tooltip>
```

### Prefer

```tsx
<Popover>
  <PopoverTrigger openOnHover>{name}</PopoverTrigger>
  <PopoverContent>
    <PeerAddress address={address} explorerLink={link} />
  </PopoverContent>
</Popover>
```

### Why

The tooltip popup is outside the tab order and closes on Tab, so keyboard users cannot reach its copy button or link. A popover keeps hover, opens on Enter and tap, and moves focus inside.

## FEAT-01 — Keep risk information out of a lazy wrapper

Source: PR #9751, #9755 (RL-20261118-002)

### Avoid

```tsx
// public/components/RiskFindings.tsx: nothing renders while the chunk loads or when it fails
export default gatedDynamic(FEATURES.X, () => import('../../components/RiskFindings'))
```

### Prefer

```tsx
import RiskFindings from '../../components/RiskFindings'

// Static: a failed chunk would hide the findings next to the risk confirmation
export default RiskFindings
```

### Why

The confirm checkbox stays on screen while the lazy findings are missing, so the user confirms a risk nobody described. The flow around it is already lazy, so the static import costs no initial load.

## WEB-08 — Push on open, replace while open

Source: PR #9987 (RL-20261211-004)

### Avoid

```ts
const openTx = (tx: string) => router.push({ pathname, query: { ...query, tx } }) // also used by Next and Previous
const closeTx = () => router.replace({ pathname, query: withoutTx(query) }) // leaves the pushed entry behind
```

### Prefer

```ts
const openTx = (tx: string) => {
  const navigate = query.tx ? router.replace : router.push
  return navigate({ pathname, query: { ...query, tx } })
}
const closeTx = () => (hasOwnEntry ? router.back() : router.replace({ pathname, query: withoutTx(query) }))
```

### Why

After stepping through ten items, Back should close the drawer once, not show the nine earlier items. The leftover entry of the first version also makes the first Back after closing do nothing.
