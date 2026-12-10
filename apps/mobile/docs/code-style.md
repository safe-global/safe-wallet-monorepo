# Code Style Guidelines

> Cyclomatic-complexity guidelines (lookup tables, early returns, switch for type discrimination, nesting limits) live in [`../../web/docs/code-style.md`](../../web/docs/code-style.md#code-complexity) and apply equally here.

## Code Structure

- **Shared components** go in `src/components/`, each in its own folder:
  ```
  Alert/
  - Alert.tsx
  - Alert.test.tsx
  - Alert.stories.tsx
  - index.tsx
  ```
- **`index.tsx` only re-exports.** Put the implementation in the named file (`Alert.tsx`), so imports read `src/components/Alert`.
- **Use named exports**, not default exports.
- **Feature-specific components and screens** go in `src/features/<Feature>/`. Subcomponents that only that feature uses go in its `components/` subfolder, with the same folder layout.

## Presentation vs. Container Components

- **Presentation component** (`Assets.tsx`): renders the UI from props. Extract any logic beyond trivial into a hook.
- **Container component** (`Assets.container.tsx`): holds the business logic (state, API calls) and passes data and callbacks to the presentation component.
