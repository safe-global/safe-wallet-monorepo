# @safe-global/store

The Redux Toolkit store code that the web and mobile apps share: the RTK Query client for the Client Gateway (CGW), its generated endpoints, and shared slices.

Set the base URL of the CGW before the first request:

```typescript
import { setBaseUrl } from '@safe-global/store/gateway/cgwClient'

setBaseUrl('YOUR_API_BASE_URL')
```

## Generated code

Do not edit `src/gateway/AUTO_GENERATED/` by hand. Regenerate it from the committed `scripts/api-schema/schema.json` with the commands in [packages/AGENTS.md](../AGENTS.md#auto-generated-files).

The `build*` scripts fetch a new schema first and overwrite `schema.json`: `build` from the production CGW, `build:dev` from staging, `build:local` from a local CGW.

Where hand-written endpoints and slices go: [packages/AGENTS.md](../AGENTS.md#packagesstore-structure).
