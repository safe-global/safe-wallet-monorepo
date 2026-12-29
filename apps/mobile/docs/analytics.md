# Mobile Analytics

The app sends events to Firebase Analytics through `src/services/analytics`. The events match the Google Analytics events of the web app.

## Rules

- **Track through the Redux middleware where an action exists.** Add a strategy to `src/store/middleware/analytics/strategies/` for events such as opening a Safe or signing a transaction. Call `trackEvent` from a component only when no Redux action marks the event.
- **Do not pass the common parameters.** Every event gets `appVersion`, `chainId`, `deviceType` and `safeAddress` automatically, from the active Safe or the route params.
- **Send addresses without the `0x` prefix**, in events and in user properties (`setUserProperty`).
- **Collection is off until the user consents** on the GetStarted screen, which calls `setAnalyticsCollectionEnabled(true)`.

## Adding an event

1. Define the event in the matching file in `src/services/analytics/events/`, with `eventName`, `eventCategory`, `eventAction` and an optional `eventLabel`.
2. For a new file, export it from `events/index.ts`.
3. Track it with a middleware strategy, or with `trackEvent(EVENT)` from `@/src/services/analytics`.

## Checking events

Development builds log the events to the console. For live events use the [Firebase Analytics DebugView](https://firebase.google.com/docs/analytics/debugview).
