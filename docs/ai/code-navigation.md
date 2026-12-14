# Code Navigation for AI Agents

- **Symbol questions → the `LSP` tool** (TypeScript language server; it follows imports and re-exports and ignores comments and strings):
  - "Who consumes this hook / component / selector / slice / endpoint / type?" → `findReferences`
  - "Where is this symbol defined?" → `goToDefinition`
  - "What are all implementations of this interface?" → `goToImplementation`
  - "What's the exported API of this file?" → `documentSymbol`
  - "Does a symbol named X exist anywhere?" → `workspaceSymbol`, with a specific query: a broad one returns tens of thousands of entries
  - "Who calls this function, and whom does it call?" → `prepareCallHierarchy` + `incomingCalls` / `outgoingCalls`
- **Structural patterns → `ast-grep`** (`sg`; install with `brew install ast-grep`), for example every `useMemo` whose deps contain `chainId`:

  ```bash
  sg -p 'useMemo(() => $$$, [$$$, chainId, $$$])' --lang tsx apps/web/src/
  sg -p 'createSlice({ name: $NAME, $$$})' --lang ts apps/web/src/
  ```

- **Strings, comments, config, UI copy, file names → plain `grep`.**

**Gotcha — default exports:** For a file that uses `export default`, aim `findReferences` at the identifier on the `export default` line, not at the local `const`/`function` binding, or you miss the importing consumers: in `apps/web/src/hooks/useSafeInfo.ts` the local binding returns ~2 refs and the `export default` line 500+. Named exports are not affected.

All operations take `filePath`, `line` (1-based), `character` (1-based) and `operation`.

## Key entry points

| Area           | Path                                         | Purpose                                              |
| -------------- | -------------------------------------------- | ---------------------------------------------------- |
| Web app entry  | `apps/web/src/pages/_app.tsx`                | Next.js app bootstrap, providers, `InitApp`          |
| Redux store    | `apps/web/src/store/index.ts`                | `makeStore()`, middleware, RTK Query APIs            |
| RTK Query APIs | `apps/web/src/store/api/gateway/`            | CGW API endpoints (balances, transactions, etc.)     |
| Feature gating | `apps/web/src/utils/gatedDynamic.tsx`        | Gated lazy wrapper for a feature's public components |
| Page layout    | `apps/web/src/components/common/PageLayout/` | Main app layout, sidebar, header                     |
| Safe info hook | `apps/web/src/hooks/useSafeInfo.ts`          | Current Safe address, owners, threshold              |
| Chain config   | `packages/store/src/gateway/chains/`         | RTK Query chains endpoint with retry logic           |
| Theme package  | `packages/theme/src/`                        | Palettes, spacing, typography tokens                 |
| Mobile entry   | `apps/mobile/src/app/_layout.tsx`            | Expo Router root layout                              |
