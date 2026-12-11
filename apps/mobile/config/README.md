# Remote-config declaration (mobile)

`remote-config.json` declares the runtime feature flags the **mobile** app expects
in the Safe Config Service, scoped to the `MOBILE` service. Validated against
`remote-config.schema.json`.

Mobile declares only the `FEATURES` keys that mobile code reads. The sync test
`remote-config.test.ts` fails if `apps/mobile/src` reads a flag that is not declared,
if a declared flag is not read anywhere, or if the file is schema-invalid.

A new mobile-only flag starts with `"enabled": false` until a separate PR releases it. When
the code stops reading a flag, remove its entry in the same PR.

A flag that mobile reads only inside `packages/utils`, such as `QUEUE_SERVICE` in
`useDelegateMutations`, goes in `KEYS_READ_IN_SHARED_MODULES` in the sync test, with
the module and the export that reads it. The test fails if that module no longer reads
the flag, or if mobile no longer imports that export from the module.

A flag shared with web uses the same `description`, `scope`, `enabled` and
`defaultChains` as in web: both services share one `Feature` row in the Config
Service, so a difference makes reconcile propose an `UPDATE` for both. The web sync
test `apps/web/config/remote-config.test.ts` fails on a difference.

See [`apps/web/config/README.md`](../../web/config/README.md) for the field
reference and the "adding a flag" / reconcile workflow — they are identical, only
the service key (`MOBILE`) and the scanned source folder differ.
