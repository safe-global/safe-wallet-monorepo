# Yarn `resolutions` rationale

The root [`package.json`](../package.json) `resolutions` block forces versions of transitive dependencies. Each entry needs a reason: without one, nobody can tell later whether a pin is still necessary.

`yarn constraints` (which also runs on `yarn install`) fails when a `resolutions` key has no line here, and when a line here has no key. Write a line as ``- **`<key>`** — <reason>``, with the key exactly as in `package.json`. Do not write the target version: it changes with each update.

"Reason not recorded" marks an entry that is older than the reasons we have. Replace it when you learn the reason, or remove the pin when you find that nothing needs it.

## Entries

### One copy of a package

- **`axios`** — the lockfile had five copies from different transitive dependencies; one pinned version also clears the Dependabot alerts (#8403).
- **`protobufjs`** — the lockfile had three copies, and the 6.x copy from `@cowprotocol/app-data` has no patched release; the pin moves all of them to the patched 7.x line (#8410).
- **`postcss`** — moves every transitive copy to a patched 8.5.x version (#8422).
- **`isows`** — one copy of the version that ships under viem, where other packages resolve a different one.
- **`react-native-quick-base64`** — `@craftzdog/react-native-buffer` asks for an older version than the direct mobile dependency (#7480).
- **`@ledgerhq/context-module`** — web and mobile must use the same Ledger SDK versions; the Speculos transport of the Ledger E2E tests needs them (#9094).
- **`@ledgerhq/device-management-kit`** — the same reason as `@ledgerhq/context-module`.
- **`@ledgerhq/device-signer-kit-ethereum`** — the same reason as `@ledgerhq/context-module`.
- **`@ledgerhq/context-module/ethers`** — gives the Ledger SDK the `ethers` version that the apps use directly, so there is one copy.
- **`@ledgerhq/device-signer-kit-ethereum/ethers`** — the same reason as `@ledgerhq/context-module/ethers`.
- **`@gnosis.pm/zodiac/ethers`** — the same reason as `@ledgerhq/context-module/ethers`.

### A dependent that pins an old or closed version

- **`ws@7.4.6`** — a dependent pins this exact version; the entry moves it to the latest 7.x release (#9719).
- **`ws@8.20.1`** — a dependent pins this exact version; the entry moves it to the latest 8.x release (#9719).
- **`ws@8.21.0`** — `ethers` pins this exact version; the entry moves it to the latest 8.x release (#10061).
- **`uuid@11.0.3`** — a dependent pins this exact version; the entry moves it to the latest 11.x release (#9719).
- **`@grpc/grpc-js@~1.9.0`** — the 1.9 line gets no more releases; the entry moves the dependent to the current 1.x line (#9719).
- **`serialize-javascript@^6.0.1`** — the 6.x line gets no more releases; the entry moves the dependent to the current major (#9719).
- **`tmp@^0.0.33`** — the 0.0.x line gets no more releases; the entry moves the dependent to 0.2.x (#9719).
- **`joi@17.9.1`** — the `@web3-onboard` packages pin this exact version; the entry moves it to the latest 17.x release (#9649).
- **`nanoid@^4.0.0`** — `@web3-onboard/core` asks for a major that gets no more releases, and web3-onboard is not maintained; it calls only the default ID generator, whose API did not change (#9657).
- **`toml@^3.0.0`** — the Trezor connector and `remark-mdx-frontmatter` use a major that gets no more releases; `parse` has the same API in the current major (#9684).

### A version that breaks something

- **`nwsapi`** — from 2.2.26, `element.matches(':modal')` recurses until the stack overflows, and tests that open a Base UI popover time out; pinned to the version Jest 29 used (#8816).

### A local patch

- **`@tamagui/image@npm:2.0.0-rc.26`** — applies `.yarn/patches/@tamagui-image-npm-2.0.0-rc.26-04087a216c.patch`, which keeps the incoming `style` and sets `width` and `height` only when they are defined (#7497).

### Reason not recorded

- **`@ethersproject/signing-key/elliptic`** — reason not recorded.
- **`motion`** — reason not recorded; added with the Spaces epic (#7168).
- **`stylus`** — reason not recorded.
- **`viem`** — reason not recorded.
- **`webpack`** — reason not recorded.
