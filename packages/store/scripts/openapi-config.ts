import type { ConfigFile } from '@rtk-query/codegen-openapi'

const config: ConfigFile = {
  schemaFile: './api-schema/schema.json',
  prettierConfigFile: '../../../.prettierrc',
  apiFile: '../src/gateway/cgwClient.ts',
  apiImport: 'cgwClient',
  exportName: 'cgwApi',
  hooks: { queries: true, lazyQueries: true, mutations: true },
  filterEndpoints: [/^(?!.*delegates).*/],
  tag: true,
  encodePathParams: true,
  outputFiles: {
    '../src/gateway/AUTO_GENERATED/about.ts': {
      filterEndpoints: [/^about/],
    },
    '../src/gateway/AUTO_GENERATED/auth.ts': {
      filterEndpoints: [/^(auth|oidcAuth)/],
    },
    '../src/gateway/AUTO_GENERATED/balances.ts': {
      filterEndpoints: [/^balances/],
    },
    '../src/gateway/AUTO_GENERATED/chains.ts': {
      filterEndpoints: [/^chains/],
    },
    '../src/gateway/AUTO_GENERATED/collectibles.ts': {
      filterEndpoints: [/^collectibles/],
    },
    '../src/gateway/AUTO_GENERATED/community.ts': {
      filterEndpoints: [/^community/],
    },
    '../src/gateway/AUTO_GENERATED/contracts.ts': {
      filterEndpoints: [/^contracts/],
    },
    '../src/gateway/AUTO_GENERATED/data-decoded.ts': {
      filterEndpoints: [/^dataDecoded/],
    },
    '../src/gateway/AUTO_GENERATED/delegates.ts': {
      filterEndpoints: [/^delegates(?!DeleteSafeDelegateV1)/],
    },
    '../src/gateway/AUTO_GENERATED/estimations.ts': {
      filterEndpoints: [/^estimations/],
    },
    '../src/gateway/AUTO_GENERATED/csv-export.ts': {
      filterEndpoints: [/^csvExport/],
    },
    '../src/gateway/AUTO_GENERATED/messages.ts': {
      filterEndpoints: [/^messages/],
    },
    '../src/gateway/AUTO_GENERATED/notifications.ts': {
      filterEndpoints: [/^notifications/],
    },
    '../src/gateway/AUTO_GENERATED/owners.ts': {
      filterEndpoints: [/^owners/],
    },
    '../src/gateway/AUTO_GENERATED/relay.ts': {
      filterEndpoints: [/^(relay|spaceRelay)/],
    },
    '../src/gateway/AUTO_GENERATED/safe-apps.ts': {
      filterEndpoints: [/^safeApps/],
    },
    '../src/gateway/AUTO_GENERATED/safes.ts': {
      filterEndpoints: [/^safes/],
    },
    '../src/gateway/AUTO_GENERATED/targeted-messages.ts': {
      filterEndpoints: [/^targetedMessaging/],
    },
    '../src/gateway/AUTO_GENERATED/tokens.ts': {
      filterEndpoints: [/^tokens/],
    },
    '../src/gateway/AUTO_GENERATED/transactions.ts': {
      filterEndpoints: [/^transactions/],
    },
    '../src/gateway/AUTO_GENERATED/users.ts': {
      filterEndpoints: [/^users/],
    },
    '../src/gateway/AUTO_GENERATED/spaces.ts': {
      filterEndpoints: [
        /^(spaces|members|spaceSafes|spaceAudit|spaceSettings|reports|spaceCounterfactualSafes|spacePolicies|policies|spaceTransactions|addressBook|userAddressBook)/,
      ],
    },
    '../src/gateway/AUTO_GENERATED/counterfactual-safes.ts': {
      filterEndpoints: [/^counterfactualSafes/],
    },
    '../src/gateway/AUTO_GENERATED/surveys.ts': {
      filterEndpoints: [/^surveys/],
    },
    '../src/gateway/AUTO_GENERATED/positions.ts': {
      filterEndpoints: [/^positions/],
    },
    '../src/gateway/AUTO_GENERATED/portfolios.ts': {
      filterEndpoints: [/^portfolio/],
    },
    '../src/gateway/AUTO_GENERATED/safe-shield.ts': {
      filterEndpoints: [/^(safeShield|spaceSafeShield)/],
    },
    '../src/gateway/AUTO_GENERATED/billing.ts': {
      filterEndpoints: [/^billing/],
    },
    '../src/gateway/AUTO_GENERATED/entitlements.ts': {
      filterEndpoints: [/^entitlements/],
    },
    '../src/gateway/AUTO_GENERATED/safenet.ts': {
      filterEndpoints: [/^safenetChecks/],
    },
  },
}

export default config
