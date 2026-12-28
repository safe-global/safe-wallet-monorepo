# Transactions

Examples derived from PR review feedback.

## Gate submit on token data readiness, never fall back to default decimals

Source: PR (RL-20260303-002)

### Avoid

```ts
const token = items.find((t) => t.tokenInfo.address === tokenAddress)
const decimals = token?.tokenInfo.decimals ?? 18 // wrong scale for USDC (6)
// ...later, while balances are still loading:
const weiAmount = safeParseUnits(rawInput, decimals) // proposes wrong amount
```

### Prefer

```ts
function getDecimals(token: Balance | undefined): number {
  const raw = token?.tokenInfo.decimals
  return raw != null ? Number(raw) : 18
}

export function useTokenBalance({ tokenAddress }) {
  const { data } = useTotalBalances()
  const token = findToken(data?.items ?? [], tokenAddress)
  const decimals = getDecimals(token)
  const isTokenDataReady = token?.tokenInfo.decimals != null
  return { token, decimals, isTokenDataReady }
}
// Consumer:
const { isTokenDataReady } = useTokenBalance({ tokenAddress })
const isValid = baseValid && isTokenDataReady // disables Review until known
```

### Why

Defaulting to 18 silently encodes the wrong unit scale; gating on the explicit ready flag prevents users from signing or proposing a transaction with the wrong amount.

## Synchronous ref guard against double-submit

Source: PR (RL-20260303-003)

### Avoid

```ts
const [isSubmitting, setIsSubmitting] = useState(false)
const handleReview = async () => {
  if (!isValid || isSubmitting || !activeSigner) return
  setIsSubmitting(true) // async — two rapid taps both pass the guard
  await proposeTransaction(...)
  setIsSubmitting(false)
}
```

### Prefer

```ts
const submittingRef = useRef(false)
const [isSubmitting, setIsSubmitting] = useState(false) // for UI only
const handleReview = async () => {
  if (!isValid || submittingRef.current || !activeSigner) return
  submittingRef.current = true // synchronous — second tap is blocked
  setIsSubmitting(true)
  try {
    await proposeTransaction(...)
  } finally {
    submittingRef.current = false
    setIsSubmitting(false)
  }
}
```

### Why

React state updates are async, so two rapid invocations can both read the old `isSubmitting=false` and propose duplicate transactions with conflicting nonces. A ref written synchronously closes the window.

## Allowlist backend-supplied receivers before signing

Source: PR #7714 (RL-20260608-006)

### Avoid

```ts
const { refundReceiver, ...fees } = (await fetchPreview(tx)).txData
return mergeIntoSafeTx(tx, { refundReceiver, ...fees })
```

### Prefer

```ts
const { refundReceiver, ...fees } = (await fetchPreview(tx)).txData
if (!TRUSTED_RECEIVERS.some((a) => sameAddress(a, refundReceiver))) {
  trackError(Errors.UNTRUSTED_RECEIVER, `Untrusted receiver ${refundReceiver} on ${chainId}`)
  throw new Error('Refusing to sign: untrusted receiver')
}
return mergeIntoSafeTx(tx, { refundReceiver, ...fees })
```

### Why

A compromised or misconfigured backend could otherwise redirect funds through a value every signer approves without seeing; telemetry surfaces a rotated collector address.

## TX-03 — Throw when a scoped dependency is missing

Source: PR #8874 (RL-20261002-002)

### Avoid

```ts
const getLatestBlockGasLimit = async (scope?: Scope) => {
  const provider = scope?.provider ?? getAppProvider()
  const block = await provider?.getBlock('latest')
  // ...
}
```

### Prefer

```ts
const getLatestBlockGasLimit = async (scope?: Scope) => {
  if (scope && !scope.provider) {
    throw Error('The provider for the selected Safe account is not initialized yet.')
  }
  const provider = scope?.provider ?? getAppProvider()
  // ...
}
```

### Why

While the scoped provider is reset, the fallback silently reads the URL chain instead of the scoped Safe's chain. Falling back only when no scope exists keeps Safe-level flows unchanged and turns the scoped gap into a loud error.

## TX-03 — Refuse to sign when the chosen option is not ready

Source: PR #9088 (RL-20261119-002)

### Avoid

```ts
// the user picked "Safe pays"; without a quote the tx is signed as signer-pays
if (!isPayFromSafe || !feeGasToken) return unchanged
```

### Prefer

```ts
if (!isPayFromSafe) return unchanged
if (!feeGasToken) {
  throw new Error('The fee quote for paying from the Safe account is not ready. Try again in a moment.')
}
```

### Why

A refetch can clear the quote while the choice stays, so the disabled button does not cover every path. The thrown error reaches the submit form, and the user never signs something other than what the card says.

## TX-03 — Derive a warning from loaded data only

Source: PR #9835 (RL-20261124-001)

### Avoid

```ts
// `loading` is false after an error, so the missing balance reads as zero
const isInsufficient = !loading && !(balance >= fee)
```

### Prefer

```ts
const isInsufficient = loaded ? balance < fee : undefined // unknown: no warning, no block
```

### Why

The wallet cannot back up an "insufficient balance" warning it derived from a request that failed, and it would block a transaction the user can pay for.

## TX-03 — Wait for the fresh read when it sets an amount

Source: PR #9942 (RL-20261130-004)

### Avoid

```ts
const { currentData, isLoading } = useQuery(args, { refetchOnMountOrArgChange: true })
return { limits: currentData, loading: isLoading } // false while old limits are refetched
```

### Prefer

```ts
const { currentData, isError, fulfilledTimeStamp = 0 } = useQuery(args, { refetchOnMountOrArgChange: true })
const isFresh = fulfilledTimeStamp >= mountedAt
return { limits: isFresh ? currentData : undefined, loading: !isFresh && !isError }
```

### Why

`isLoading` covers the first load only. The new limit is computed from the old one, so a stale read ends up in the signed amount.

## TX-06 — A label needs target, operation and function

Source: PR #9849 (RL-20261207-001)

### Avoid

```ts
// any contract, and even a delegate call, gets the trusted name
const label = isGuardSelector(call.data) ? 'Policy guard' : undefined
```

### Prefer

```ts
const isGuardCall = call.operation === OperationType.Call && isPolicyGuardOnChain(chainId, call.to)
const label = isGuardCall && isGuardSelector(call.data) ? 'Policy guard' : undefined
// without a label the row shows contract, value, operation and parameters
```

### Why

A selector says nothing about where a call goes, and a delegate call runs foreign code on the Safe's own storage. A signer trusts the name and stops reading.

## TX-06 — Replace the generic details only for a batch you fully cover

Source: PR #10232 (RL-20261222-003)

### Avoid

```tsx
const isPolicyChange = calls.some(isGuardCall) // the transfer in the same batch disappears
return isPolicyChange ? <PolicyRules calls={calls} /> : <BatchDetails calls={calls} />
```

### Prefer

```tsx
const isOnlyPolicyChange = calls.every((call) => BigInt(call.value) === 0n && isGuardConfigurationCall(call))
return isOnlyPolicyChange ? <PolicyRules calls={calls} /> : <BatchDetails calls={calls} />
```

### Why

One recognised call says nothing about the others. The signer would approve a transfer that no part of the screen mentions.
