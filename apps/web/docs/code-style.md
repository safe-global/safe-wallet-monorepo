# 💝 Code Style Guidelines

## Principles

- Avoid stylistic changes outside the lines you need to change (reordered imports, added blank lines): they cause merge conflicts and slow the review.
- Prefer `map`/`filter` over `reduce`/`forEach`.
- `sort` and `pop` mutate the array; copy it first.
- Do not initialize things at module level; export an init function.
- Name booleans with `is`: `isLoading`, not `loading`.
- Avoid prepositions in names: `restoreStoredValue`, not `restoreFromLocalStorage`.
- Export something only for a unit test with a `_` prefix: `_getOnboardConfig`.
- Config-like constants are in UPPER_CASE: `INFURA_URL`.

## Code Complexity

Applies to the web and mobile codebases.

1. **Use a lookup table instead of a chain of 5+ `if`/`else if`** – `const handlers = { a: doA, b: doB }; handlers[type]?.()`
2. **Use early returns instead of nested conditions** – maximum 3 levels of nesting
3. **Use `switch` for type discrimination**
4. **Long functions are a smell, not a trigger** – past ~20 lines, look for a responsibility to isolate (see [docs/ai/when-to-extract-a-function.md](../../../docs/ai/when-to-extract-a-function.md)); never split by line count alone
