import type { Meta, StoryObj } from '@storybook/react'
import { AbiCoder, id, Interface } from 'ethers'
import { http, HttpResponse } from 'msw'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'
import { encodeMultiSendData, EthSafeTransaction } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType } from '@safe-global/types-kit'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type { Balances } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import type { Erc20TokenMetadata } from '@safe-global/store/gateway/AUTO_GENERATED/tokens'
import type {
  CounterpartyAnalysisDto,
  ThreatAnalysisResponseDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/safe-shield'
import type {
  CustomTransactionInfo,
  Transaction,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type {
  ActivePolicyDto,
  SpacePoliciesGetPendingPoliciesV1ApiResponse,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { SAFE_ADDRESSES, safeFixtures } from '@safe-global/test/msw/fixtures'
import { MOCK_SPACE_ID } from '@/stories/mocks/ids'
import { createChainData, createChainsPageData } from '@/stories/mocks/chains'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { createChainsPageDataV2 } from '@/stories/mocks/chains'
import ConfirmTxFlow from '@/components/tx-flow/flows/ConfirmTx'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { GUARD_STORAGE_SLOT, MODULE_GUARD_STORAGE_SLOT } from '@/features/policy-guard/public/constants'
import {
  buildAllowlistConfigurations,
  buildAllowlistRemovalConfigurations,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { TWAP_FALLBACK_HANDLER } from '@/features/swap/public/utils'
import {
  RECIPIENTS_SEARCH_PLACEHOLDER,
  TOKENS_SEARCH_PLACEHOLDER,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { mockAllowlistPolicy } from '../../../public/utils/allowlistPolicies'
import { asActivePolicy } from '../../../public/utils/policies'
import ApplyAllowlistFlow from '../ApplyAllowlistFlow'
import CancelAllowlistFlow from '../CancelAllowlistFlow'
import ConfirmAllowlistFlow from '../ConfirmAllowlistFlow'
import RemoveAllowlistFlow from '../RemoveAllowlistFlow'
import RemoveGuardFlow from '../RemoveGuardFlow'
import RecipientAllowlistFlow from '.'
import EditRecipientAllowlistFlow from './EditFlow'
import AllowlistTransactionCalls from './ReviewStep/AllowlistTransactionCalls'
import { toPolicyReview } from './ReviewStep/policyReview'

/** The policy guard is only deployed on Sepolia. */
const CHAIN_ID = '11155111'
const EF_SAFE = SAFE_ADDRESSES.efSafe.address
const OWNERS = safeFixtures.efSafe.owners.slice(0, 3).map(({ value }) => value)
/** What `wallet: 'owner'` resolves to. */
const WALLET = OWNERS[0]
const RPC_URL = 'https://rpc.recipient-allowlist.story'
/** The Safe load, the guard RPC read and the setup build run one after another before the form enables. */
const LOAD = { timeout: 30000 }
const FOREIGN_GUARD = '0x1a4F7b8C9d0E1f2a3B4c5D6e7F8091A2b3C4c802'
const POLICY_GUARD = getPolicyGuardAddress(CHAIN_ID)!

const SEPOLIA_USDC = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'
const SEPOLIA_USDT = '0xaA8E23Fb1079EA71e0a56F48a2aA51851D8433D0'
const SEPOLIA_WETH = '0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14'
const SEPOLIA_LINK = '0x779877A7B0D9E8603169DdbD7836e478b4624789'
const SEPOLIA_DAI = '0xFF34B3d4Aee8ddCd6F9AFFFB6Fe49bD371b8a357'
const SEPOLIA_UNI = '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984'

const logo = (address: string) => `mock-assets/safe-transaction-assets.safe.global/tokens/logos/${address}.webp`
const USDC_LOGO = logo('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48')
const USDT_LOGO = 'mock-assets/assets.coingecko.com/coins/images/325/large/Tether.webp'

const baseChain = createChainData()
const chain: Chain = {
  ...baseChain,
  chainId: CHAIN_ID,
  rpcUri: { authentication: 'NO_AUTHENTICATION', value: RPC_URL },
  publicRpcUri: { authentication: 'NO_AUTHENTICATION', value: RPC_URL },
  features: [...baseChain.features, FEATURES.POLICY_RECIPIENT_ALLOWLIST],
}

const chainHandlers = [
  http.get(/\/v1\/chains\/\d+$/, () => HttpResponse.json(chain)),
  http.get(/\/v1\/chains$/, () => HttpResponse.json(createChainsPageData(chain))),
  http.get(/\/v2\/chains$/, () => HttpResponse.json(createChainsPageDataV2(chain))),
]

const spaceSafesHandler = http.get(/\/v1\/spaces\/[^/]+\/safes$/, () =>
  HttpResponse.json({ safes: { [CHAIN_ID]: [EF_SAFE] } }),
)

type SpacePolicies = { active?: ActivePolicyDto[]; pending?: SpacePoliciesGetPendingPoliciesV1ApiResponse }

const spacePoliciesHandlers = ({ active = [], pending = [] }: SpacePolicies) => [
  http.get(/\/v1\/spaces\/[^/]+\/policies\/active$/, () => HttpResponse.json(active)),
  http.get(/\/v1\/spaces\/[^/]+\/policies\/pending$/, () => HttpResponse.json(pending)),
]

const owner = (value: string) => ({ value, name: null, logoUri: null })

const safeOverviewHandler = http.get(/\/v2\/safes$/, () =>
  HttpResponse.json([
    {
      address: { value: EF_SAFE, name: null, logoUri: null },
      chainId: CHAIN_ID,
      threshold: 2,
      owners: OWNERS.map(owner),
      fiatTotal: '48211',
      queued: 0,
      awaitingConfirmation: null,
    },
  ]),
)

const safeInfoHandler = (version: string, txGuard?: string, fallbackHandler = safeFixtures.efSafe.fallbackHandler) =>
  http.get(/\/v1\/chains\/\d+\/safes\/0x[a-fA-F0-9]+$/, () =>
    HttpResponse.json({
      ...safeFixtures.efSafe,
      chainId: CHAIN_ID,
      version,
      guard: txGuard ? { value: txGuard, name: null, logoUri: null } : null,
      fallbackHandler,
      threshold: 2,
      owners: OWNERS.map(owner),
    }),
  )

const token = (address: string, symbol: string, name: string, logoUri: string, decimals = 6) => ({
  address,
  symbol,
  name,
  logoUri,
  decimals,
})

const nativeToken = token(ZERO_ADDRESS, 'ETH', 'Ether', chain.nativeCurrency.logoUri, 18)
const balances: Balances = {
  fiatTotal: '48211',
  items: [
    {
      tokenInfo: { ...token(SEPOLIA_USDC, 'USDC', 'USD Coin', USDC_LOGO), type: 'ERC20' as const },
      balance: '42310550000',
    },
    {
      tokenInfo: { ...token(SEPOLIA_USDT, 'USDT', 'Tether USD', USDT_LOGO), type: 'ERC20' as const },
      balance: '4200000000',
    },
    { tokenInfo: { ...nativeToken, type: 'NATIVE_TOKEN' as const }, balance: '620000000000000000' },
  ].map((item, index) => ({
    ...item,
    fiatBalance: ['42310.55', '4200', '1700'][index],
    fiatConversion: '1',
    fiatBalance24hChange: '0',
  })),
}
const balancesHandler = http.get(/\/v1\/chains\/\d+\/safes\/0x[a-fA-F0-9]+\/balances\/[a-z]+/, () =>
  HttpResponse.json(balances),
)

const popularTokens: Erc20TokenMetadata[] = [
  token(SEPOLIA_USDC, 'USDC', 'USD Coin', USDC_LOGO),
  token(SEPOLIA_WETH, 'WETH', 'Wrapped Ether', logo('0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'), 18),
  token(SEPOLIA_LINK, 'LINK', 'Chainlink', logo('0x514910771AF9Ca656af840dff83E8264EcF986CA'), 18),
  token(SEPOLIA_DAI, 'DAI', 'Dai Stablecoin', logo('0x6B175474E89094C44Da98b954EedeAC495271d0F'), 18),
  token(SEPOLIA_USDT, 'USDT', 'Tether USD', USDT_LOGO),
  token(SEPOLIA_UNI, 'UNI', 'Uniswap', logo('0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984'), 18),
].map((item) => ({ ...item, trusted: true, type: 'ERC20' as const }))
const popularTokensHandler = http.get(/\/v1\/chains\/\d+\/tokens(\?|$)/, () => HttpResponse.json(popularTokens))

const PAYROLL = '0x4bc91d2e3f4a5b6c7d8e9f0a1b2c3d4e5f60a88b'
const CONTRACTOR = '0x7a219e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b4412'
const OPS_WALLET = '0x1f8e2a3b4c5d6e7f8091a2b3c4d5e6f708195517'
const COINBASE = '0x9cd45e6f708192a3b4c5d6e7f8091a2b3c4d9013'

const spaceContact = (name: string, address: string) => ({
  name,
  address,
  chainIds: [CHAIN_ID],
  createdBy: '',
  createdByUserId: 1,
  lastUpdatedBy: '',
  lastUpdatedByUserId: 1,
  createdAt: '',
  updatedAt: '',
})

const SPACE_CONTACTS = [
  spaceContact('Payroll — Deel', PAYROLL),
  spaceContact('Coinbase Prime', COINBASE),
  spaceContact('Legal counsel', '0x5e2a1b3c4d5e6f708192a3b4c5d6e7f8091a77d0'),
  spaceContact('Payroll provider', '0x9f13a4b5c6d7e8f9012a3b4c5d6e7f8091a2c2a8'),
  spaceContact('Marketing agency', '0x3b47c8d9e0f1a2b3c4d5e6f708192a3b4c5d0e91'),
]

const spaceAddressBookHandler = (contacts = SPACE_CONTACTS) =>
  http.get(/\/v1\/spaces\/[^/]+\/address-book$/, () => HttpResponse.json({ spaceUuid: MOCK_SPACE_ID, data: contacts }))

const LOCAL_CONTACTS = Object.fromEntries(
  [
    [EF_SAFE, 'Payments'],
    [CONTRACTOR, 'Contractor — M. Ito'],
    [OPS_WALLET, 'Ops wallet'],
    ['0x6a1b2c3d4e5f60718293a4b5c6d7e8f901a2b3c4', 'savings-safe'],
    ['0x7b2c3d4e5f60718293a4b5c6d7e8f901a2b3c4d5', 'vault-safe'],
  ].map(([address, name]) => [checksumAddress(address), name]),
)

type PreviewRequest = { to: string; data: string; value: string; operation: number }

/** CGW's preview of the setup multisend; without decoded actions, as the review lists them itself. */
const txPreviewHandler = http.post(/\/v1\/chains\/\d+\/transactions\/0x[a-fA-F0-9]+\/preview$/, async ({ request }) => {
  const { to, data, value, operation } = (await request.json()) as PreviewRequest
  const target = { value: to, name: 'Safe: MultiSendCallOnly 1.4.1', logoUri: null }
  return HttpResponse.json({
    txInfo: {
      type: 'Custom',
      to: target,
      dataSize: String((data.length - 2) / 2),
      value,
      isCancellation: false,
      methodName: 'multiSend',
    },
    txData: { hexData: data, dataDecoded: null, to: target, value, operation, trustedDelegateCallTarget: true },
  })
})

type RpcRequest = { id: number; method: string; params?: unknown[] }

const abiCoder = AbiCoder.defaultAbiCoder()
const CALL_RESULTS: Record<string, string> = {
  [id('nonce()').slice(0, 10)]: abiCoder.encode(['uint256'], [12]),
  [id('VERSION()').slice(0, 10)]: abiCoder.encode(['string'], ['1.5.0']),
  [id('DELAY()').slice(0, 10)]: abiCoder.encode(['uint256'], [24 * 60 * 60]),
}

/** Each guard slot: empty, our policy guard, or a guard the app does not know. */
const rpcHandler = (moduleGuard: string, txGuard = ZERO_ADDRESS) =>
  http.post(RPC_URL, async ({ request }) => {
    const body = (await request.json()) as RpcRequest | RpcRequest[]
    const guardBySlot: Record<string, string> = {
      [MODULE_GUARD_STORAGE_SLOT]: moduleGuard,
      [GUARD_STORAGE_SLOT]: txGuard,
    }
    const respond = ({ id, method, params }: RpcRequest) => {
      if (method === 'eth_chainId') {
        return { jsonrpc: '2.0', id, result: `0x${Number(CHAIN_ID).toString(16)}` }
      }
      if (method === 'eth_getStorageAt') {
        const guard = guardBySlot[String(params?.[1]).toLowerCase()] ?? ZERO_ADDRESS
        return { jsonrpc: '2.0', id, result: `0x${guard.slice(2).padStart(64, '0')}` }
      }
      if (method === 'eth_blockNumber') {
        return { jsonrpc: '2.0', id, result: '0x1' }
      }
      if (method === 'eth_getCode') {
        return { jsonrpc: '2.0', id, result: '0x6080' }
      }
      if (method === 'eth_call') {
        const selector = String((params?.[0] as { data?: string })?.data).slice(0, 10)
        const result = CALL_RESULTS[selector]
        if (result) {
          return { jsonrpc: '2.0', id, result }
        }
      }
      return { jsonrpc: '2.0', id, result: null }
    }
    return HttpResponse.json(Array.isArray(body) ? body.map(respond) : respond(body))
  })

type HandlerOptions = { version?: string; moduleGuard?: string; txGuard?: string; policies?: SpacePolicies }

const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  authenticated: true,
  layout: 'fullPage',
  shadcn: true,
  pathname: '/spaces/policies',
  query: { spaceId: MOCK_SPACE_ID },
  store: { addressBook: { [CHAIN_ID]: LOCAL_CONTACTS } },
})

const handlers = ({ version = '1.5.0', moduleGuard = ZERO_ADDRESS, txGuard, policies = {} }: HandlerOptions = {}) => [
  ...chainHandlers,
  spaceSafesHandler,
  ...spacePoliciesHandlers(policies),
  safeOverviewHandler,
  safeInfoHandler(version, txGuard),
  balancesHandler,
  popularTokensHandler,
  spaceAddressBookHandler(),
  rpcHandler(moduleGuard, txGuard),
  txPreviewHandler,
  ...setup.handlers,
]

const pickSafe = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  const trigger = await canvas.findByTestId('safe-account-selector', {}, LOAD)
  await waitFor(() => expectEnabled(trigger), LOAD)
  await userEvent.click(trigger)
  await userEvent.click(await screen.findByRole('option', { name: /Payments/ }, LOAD))
}

const expectEnabled = (element: HTMLElement) => {
  if (element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true') {
    throw new Error('Not enabled yet')
  }
}

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow',
  component: RecipientAllowlistFlow,
  parameters: {
    layout: 'fullscreen',
    ...setup.parameters,
    msw: { handlers: handlers() },
  },
  decorators: [setup.decorator],
} satisfies Meta<typeof RecipientAllowlistFlow>

export default meta
type Story = StoryObj<typeof meta>

/** The real TxFlow chrome at Space level with no Safe picked yet. */
export const CreateNoAccount: Story = {
  play: async ({ canvasElement }) => {
    const trigger = await within(canvasElement).findByTestId('safe-account-selector', {}, LOAD)
    await expect(trigger).toBeVisible()
  },
}

/** Waits for a search field of the card that the picked Safe, or the card's token, enables. */
const enabledSearch = async (canvasElement: HTMLElement, name: string, cardIndex = 0) => {
  const canvas = within(canvasElement)
  return waitFor(() => {
    const card = canvas.getAllByTestId('allowlist-token-card')[cardIndex]
    const field = within(card).getByRole('combobox', { name })
    expectEnabled(field)
    return field
  }, LOAD)
}

/** A Safe picked and nothing chosen yet: the focused token search lists its tokens and the popular ones. */
export const CreateNoRecipients: Story = {
  play: async ({ canvasElement }) => {
    await pickSafe(canvasElement)
    await userEvent.click(await enabledSearch(canvasElement, TOKENS_SEARCH_PLACEHOLDER))
    await expect(await screen.findByRole('option', { name: /USDT/ }, LOAD)).toBeVisible()
  },
}

const pickToken = async (canvasElement: HTMLElement, cardIndex: number, symbol: string) => {
  await userEvent.click(await enabledSearch(canvasElement, TOKENS_SEARCH_PLACEHOLDER, cardIndex))
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(`\\b${symbol}\\b`) }, LOAD))
}

const pickRecipients = async (canvasElement: HTMLElement, cardIndex: number, names: string[]) => {
  await userEvent.click(await enabledSearch(canvasElement, RECIPIENTS_SEARCH_PLACEHOLDER, cardIndex))
  for (const name of names) {
    await userEvent.click(await screen.findByRole('option', { name: new RegExp(name) }, LOAD))
  }
  await userEvent.keyboard('{Escape}')
  const card = within(within(canvasElement).getAllByTestId('allowlist-token-card')[cardIndex])
  for (const name of names) {
    await expect(await card.findByRole('button', { name: `Allow ${name}` })).toHaveAttribute('aria-pressed', 'true')
  }
}

/** Adds a card, then picks its token and its recipients. */
const addTokenCard = async (canvasElement: HTMLElement, cardIndex: number, symbol: string, names: string[]) => {
  if (cardIndex > 0) {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Add token' }))
  }
  await pickToken(canvasElement, cardIndex, symbol)
  await pickRecipients(canvasElement, cardIndex, names)
}

/** The cards remount when the Safe account resolves, which also enables Add token: touch them only after that. */
const settledTokenCards = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  await waitFor(() => expectEnabled(canvas.getByTestId('add-token-btn')), LOAD)
  return canvas.getAllByTestId('allowlist-token-card')
}

const goToReview = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  const next = await canvas.findByTestId('next-btn')
  await waitFor(() => expectEnabled(next), LOAD)
  await userEvent.click(next)
  await expect(await canvas.findByTestId('allowlist-setup-actions', {}, LOAD)).toBeVisible()
}

const createAllowlist = async (canvasElement: HTMLElement) => {
  await pickSafe(canvasElement)
  await addTokenCard(canvasElement, 0, 'USDT', ['Payroll — Deel', 'Contractor — M. Ito', 'Coinbase Prime'])
  await addTokenCard(canvasElement, 1, 'ETH', ['Ops wallet', 'Coinbase Prime'])
}

/** A USDT card with three recipients from the address book, and an ETH card with two. */
export const Create: Story = {
  play: ({ canvasElement }) => createAllowlist(canvasElement),
}

/** No guard yet: the review lists configureImmediately, with the three setter deletes, the MultiSend policy and fallbacks, then both setters. */
export const Review: Story = {
  play: async ({ canvasElement }) => {
    await createAllowlist(canvasElement)
    await goToReview(canvasElement)
  },
}

/** The policy guard is already in both slots: one requestConfiguration call. */
export const ReviewGuardEnabled: Story = {
  parameters: { msw: { handlers: handlers({ txGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD }) } },
  play: Review.play,
}

/** Only the module guard is set: a request plus setGuard. */
export const ReviewMissingTransactionGuard: Story = {
  parameters: { msw: { handlers: handlers({ moduleGuard: POLICY_GUARD }) } },
  play: Review.play,
}

/** USDC, USDT and ETH, each with its own recipients: two ERC-20 rules and one native rule per recipient. */
export const ReviewMixedTokens: Story = {
  play: async ({ canvasElement }) => {
    await pickSafe(canvasElement)
    await addTokenCard(canvasElement, 0, 'USDC', ['Payroll — Deel', 'Coinbase Prime'])
    await addTokenCard(canvasElement, 1, 'USDT', ['Contractor — M. Ito'])
    await addTokenCard(canvasElement, 2, 'ETH', ['Ops wallet', 'Coinbase Prime'])
    await goToReview(canvasElement)
  },
}

/** The Safe has a module guard the app does not know: the form is replaced by the guard banner. */
export const CreateAnotherGuard: Story = {
  parameters: { msw: { handlers: handlers({ moduleGuard: FOREIGN_GUARD }) } },
  play: async ({ canvasElement }) => {
    await pickSafe(canvasElement)
    await expect(await within(canvasElement).findByTestId('guard-status-destructive', {}, LOAD)).toBeVisible()
  },
}

/** The Safe's version cannot take a policy guard: it is disabled in the account picker. */
export const CreateOldVersion: Story = {
  parameters: { msw: { handlers: handlers({ version: '1.3.0' }) } },
  play: async ({ canvasElement }) => {
    const trigger = await within(canvasElement).findByTestId('safe-account-selector', {}, LOAD)
    await waitFor(() => expectEnabled(trigger), LOAD)
    await userEvent.click(trigger)
    await expect(await screen.findByRole('option', { name: /Payments/ })).toHaveAttribute('aria-disabled', 'true')
  },
}

/** The live allowlist of the Payments Safe, as CGW serves it: USDC to the payroll and the contractor. */
const liveAllowlistDto: ActivePolicyDto = {
  type: 'erc20-transfer',
  enforcement: {
    via: 'guard',
    guards: {
      transactionGuard: { policyContract: POLICY_GUARD, safePolicyGuard: POLICY_GUARD },
      moduleGuard: { policyContract: POLICY_GUARD, safePolicyGuard: POLICY_GUARD },
    },
    access: { target: SEPOLIA_USDC, selector: '0xa9059cbb', operation: 'CALL' },
  },
  enabled: true,
  safe: { chainId: CHAIN_ID, address: EF_SAFE },
  data: {
    tokenAddress: SEPOLIA_USDC,
    tokenMetadata: { ...token(SEPOLIA_USDC, 'USDC', 'USD Coin', USDC_LOGO), type: 'ERC20', trusted: true },
    recipients: [PAYROLL, CONTRACTOR].map((account) => ({ account, permission: 'ALWAYS' as const })),
  },
}

/** A first setup of the Payments Safe, queued and waiting for a second signature. */
const queuedSetup: SpacePoliciesGetPendingPoliciesV1ApiResponse = [
  {
    kind: 'immediate-guard-policies',
    status: 'in-signing',
    safe: { chainId: CHAIN_ID, address: EF_SAFE },
    guard: POLICY_GUARD,
    configurations: [
      {
        target: SEPOLIA_USDC,
        selector: '0xa9059cbb',
        operation: 0,
        policy: POLICY_GUARD,
        data: AbiCoder.defaultAbiCoder().encode(['tuple(address recipient, uint8 permission)[]'], [[[PAYROLL, 2]]]),
        tokenMetadata: { ...token(SEPOLIA_USDC, 'USDC', 'USD Coin', USDC_LOGO), type: 'ERC20', trusted: true },
      },
    ],
    transaction: {
      safeTxHash: id('queued-setup'),
      nonce: 12,
      confirmations: 1,
      confirmationsRequired: 2,
      proposedAt: 1_781_300_000,
      proposer: WALLET,
    },
  },
]

/** The Payments Safe has a live allowlist: picking it turns the setup into its edit, filled with USDC and its recipients. */
export const CreateSafeWithAllowlist: Story = {
  parameters: {
    msw: {
      handlers: handlers({
        txGuard: POLICY_GUARD,
        moduleGuard: POLICY_GUARD,
        policies: { active: [liveAllowlistDto] },
      }),
    },
  },
  play: async ({ canvasElement }) => {
    await pickSafe(canvasElement)
    const canvas = within(canvasElement)
    await expect(await canvas.findByTestId('safe-account-readonly', {}, LOAD)).toBeVisible()
    const [usdcCard] = await settledTokenCards(canvasElement)
    await expect(within(usdcCard).getByRole('button', { name: 'Allow USDC' })).toBeVisible()
  },
}

/** The live allowlist of the Payments Safe with the guard in the transaction slot only, as CGW serves it. */
const partlyEnabledAllowlistDto: ActivePolicyDto = {
  ...liveAllowlistDto,
  enforcement: {
    via: 'guard',
    guards: { transactionGuard: { policyContract: POLICY_GUARD, safePolicyGuard: POLICY_GUARD } },
    access: { target: SEPOLIA_USDC, selector: '0xa9059cbb', operation: 'CALL' },
  },
}

/** Only the transaction guard is set: setup is blocked, and the banner offers to remove the allowlist. */
export const CreateMissingModuleGuard: Story = {
  parameters: {
    msw: { handlers: handlers({ txGuard: POLICY_GUARD, policies: { active: [partlyEnabledAllowlistDto] } }) },
  },
  play: async ({ canvasElement }) => {
    await pickSafe(canvasElement)
    await expect(await within(canvasElement).findByRole('button', { name: 'Remove allowlist' }, LOAD)).toBeVisible()
  },
}

/** The Payments Safe has a first setup waiting for signatures: the selector lists it as not selectable. */
export const CreateSafeWithAllowlistWaiting: Story = {
  parameters: { msw: { handlers: handlers({ policies: { pending: queuedSetup } }) } },
  play: async ({ canvasElement }) => {
    const trigger = await within(canvasElement).findByTestId('safe-account-selector', {}, LOAD)
    await waitFor(() => expectEnabled(trigger), LOAD)
    await userEvent.click(trigger)
    await waitFor(
      async () =>
        expect(await screen.findByRole('option', { name: /Payments/ })).toHaveAttribute('aria-disabled', 'true'),
      LOAD,
    )
  },
}

const live = (...accounts: string[]) => accounts.map((account) => ({ account, permission: 'ALWAYS' as const }))

/** Each live token has its own recipients. */
const editPolicy = asActivePolicy(
  mockAllowlistPolicy({
    safe: { address: EF_SAFE, chainId: CHAIN_ID },
    enforcement: { via: 'guard', guardAddress: POLICY_GUARD },
    data: {
      entries: [
        {
          token: { address: SEPOLIA_USDC, symbol: 'USDC', decimals: 6, logoUri: USDC_LOGO },
          recipients: live(PAYROLL, CONTRACTOR, OPS_WALLET, COINBASE),
        },
        {
          token: { address: SEPOLIA_USDT, symbol: 'USDT', decimals: 6, logoUri: USDT_LOGO },
          recipients: live(PAYROLL, CONTRACTOR),
        },
        {
          token: { address: ZERO_ADDRESS, symbol: 'ETH', decimals: 18, logoUri: chain.nativeCurrency.logoUri },
          recipients: live(OPS_WALLET),
        },
      ],
    },
  }),
)

const renderEdit = () => <EditRecipientAllowlistFlow policy={editPolicy} />

/** The live Payments allowlist, opened from its side panel: a card per live token with its own recipients. */
export const EditCreate: Story = {
  render: renderEdit,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('button', { name: 'Allow USDT' }, LOAD)).toBeVisible()
  },
}

const COINBASE_CHIP = new RegExp(`^Allow (Coinbase Prime|${shortenAddress(checksumAddress(COINBASE))})$`)

/** The USDT card removed and Coinbase Prime taken off USDC: the review marks both removed beside the rest. */
export const EditReviewTwoChanges: Story = {
  render: renderEdit,
  parameters: { msw: { handlers: handlers({ txGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD }) } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const [usdcCard, usdtCard] = await settledTokenCards(canvasElement)
    await userEvent.click(within(usdtCard).getByRole('button', { name: 'Remove token' }))
    await userEvent.click(within(usdcCard).getByRole('button', { name: COINBASE_CHIP }))
    await goToReview(canvasElement)
    await expect(canvas.getAllByText('Removed').length).toBeGreaterThan(0)
  },
}

const contactsWithLongName = SPACE_CONTACTS.map((contact) =>
  contact.address === PAYROLL ? { ...contact, name: 'Payroll — Deel, quarterly vendor payments for Europe' } : contact,
)

/** USDC keeps a recipient with a long name, loses Coinbase Prime and gains two: the review lists all of them. */
export const EditReviewLongName: Story = {
  render: renderEdit,
  parameters: {
    msw: {
      handlers: [
        spaceAddressBookHandler(contactsWithLongName),
        ...handlers({ txGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const [usdcCard] = await settledTokenCards(canvasElement)
    await userEvent.click(within(usdcCard).getByRole('button', { name: COINBASE_CHIP }))
    await pickRecipients(canvasElement, 0, ['Legal counsel', 'Marketing agency'])
    await goToReview(canvasElement)
    const summary = within(within(canvasElement).getByTestId('allowlist-review-summary'))
    await expect(summary.getAllByText('Added')).toHaveLength(2)
    await expect(summary.getAllByText('Removed')).toHaveLength(1)
  },
}

const safeShieldHandlers = [
  http.post(/\/v1\/chains\/\d+\/security\/0x[a-fA-F0-9]+\/counterparty-analysis$/, () =>
    HttpResponse.json<CounterpartyAnalysisDto>({ recipient: {}, contract: {}, deadlock: {} }),
  ),
  http.post(/\/v1\/chains\/\d+\/security\/0x[a-fA-F0-9]+\/threat-analysis$/, () =>
    HttpResponse.json<ThreatAnalysisResponseDto>({
      THREAT: [
        {
          severity: 'OK',
          type: 'NO_THREAT',
          title: 'No threat detected',
          description: 'Threat analysis found no issues',
        },
      ],
      BALANCE_CHANGE: [],
    }),
  ),
]

const guardInstalledHandlers = [
  ...safeShieldHandlers,
  ...handlers({ txGuard: POLICY_GUARD, moduleGuard: POLICY_GUARD }),
]

/** USDC to the payroll and the contractor. */
const allowlistRules = [{ tokenAddress: SEPOLIA_USDC, recipients: [PAYROLL, CONTRACTOR].map(checksumAddress) }]
const allowlistConfigurations = buildAllowlistConfigurations(CHAIN_ID, allowlistRules)
/** One row per token's transfers and one per other configuration; a setup removes nothing. */
const allowlistReview = toPolicyReview(CHAIN_ID, EF_SAFE, allowlistConfigurations)
const allowlistRowCount =
  allowlistReview.transfers.length + allowlistReview.signerActions.length + allowlistReview.otherConfigurations.length

const expectSetupActions = async (canvasElement: HTMLElement) => {
  await expect(await within(canvasElement).findByTestId('allowlist-setup-actions', {}, LOAD)).toBeVisible()
}

/** The guard's delay is over: the second transaction replays the requested rules on the guard. */
export const ApplyReview: Story = {
  render: () => (
    <ApplyAllowlistFlow
      chainId={CHAIN_ID}
      safeAddress={EF_SAFE}
      guardAddress={POLICY_GUARD}
      operation="create"
      configurations={allowlistConfigurations}
    />
  ),
  parameters: { msw: { handlers: guardInstalledHandlers } },
  play: ({ canvasElement }) => expectSetupActions(canvasElement),
}

/** The first transaction of a removal: one request, whose root deletes the rules and lets the guard be taken off. */
export const RemoveReview: Story = {
  render: () => (
    <RemoveAllowlistFlow chainId={CHAIN_ID} safeAddress={EF_SAFE} guardAddress={POLICY_GUARD} rules={allowlistRules} />
  ),
  parameters: { msw: { handlers: guardInstalledHandlers } },
  play: async ({ canvasElement }) => {
    await expectSetupActions(canvasElement)
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Expand all' }))
    await expect(await within(canvasElement).findAllByTestId('allowlist-recipient')).toHaveLength(2)
  },
}

/** A removal's delay is over: applying it revokes every recipient and lets the guard be taken off. */
export const ApplyRemovalReview: Story = {
  render: () => (
    <ApplyAllowlistFlow
      chainId={CHAIN_ID}
      safeAddress={EF_SAFE}
      guardAddress={POLICY_GUARD}
      operation="remove"
      configurations={buildAllowlistRemovalConfigurations({
        chainId: CHAIN_ID,
        safeAddress: EF_SAFE,
        rules: allowlistRules,
      })}
    />
  ),
  parameters: { msw: { handlers: guardInstalledHandlers } },
  play: ({ canvasElement }) => expectSetupActions(canvasElement),
}

/** The guard holds only the module slot, so the summary says that modules stay blocked, not the Safe account. */
export const ApplyRemovalReviewModuleGuardOnly: Story = {
  render: () => (
    <ApplyAllowlistFlow
      chainId={CHAIN_ID}
      safeAddress={EF_SAFE}
      guardAddress={POLICY_GUARD}
      operation="remove"
      missingGuardSlot="transaction"
      configurations={buildAllowlistRemovalConfigurations({
        chainId: CHAIN_ID,
        safeAddress: EF_SAFE,
        rules: allowlistRules,
      })}
    />
  ),
  parameters: { msw: { handlers: guardInstalledHandlers } },
  play: ({ canvasElement }) => expectSetupActions(canvasElement),
}

const removeGuardHandlers = (fallbackHandler: string) => [
  safeInfoHandler('1.5.0', POLICY_GUARD, { value: fallbackHandler, name: null, logoUri: null }),
  ...guardInstalledHandlers,
]

/** The last transaction of a removal: both guard slots emptied and the fallback handler set back. */
export const RemoveGuardReview: Story = {
  render: () => <RemoveGuardFlow chainId={CHAIN_ID} safeAddress={EF_SAFE} />,
  parameters: { msw: { handlers: removeGuardHandlers('0x54e86d004d71a8D2112ec75FaCE57D730b0433F3') } },
  play: ({ canvasElement }) => expectSetupActions(canvasElement),
}

/** The Safe uses a fallback handler that the allowlist setup did not set, so the review warns that it is replaced. */
export const RemoveGuardReplacesFallbackHandler: Story = {
  render: () => <RemoveGuardFlow chainId={CHAIN_ID} safeAddress={EF_SAFE} />,
  parameters: { msw: { handlers: removeGuardHandlers(TWAP_FALLBACK_HANDLER) } },
  play: async ({ canvasElement }) => {
    await expectSetupActions(canvasElement)
    await within(canvasElement).findByTestId('replaced-fallback-handler-warning')
  },
}

const removalConfigurations = buildAllowlistRemovalConfigurations({
  chainId: CHAIN_ID,
  safeAddress: EF_SAFE,
  rules: allowlistRules,
})

/** An edit is cancelled before it applies: one `invalidateRoot` with the root of the edit. */
export const CancelEditReview: Story = {
  render: () => (
    <CancelAllowlistFlow
      chainId={CHAIN_ID}
      safeAddress={EF_SAFE}
      guardAddress={POLICY_GUARD}
      change="edit"
      root={getConfigurationRoot(allowlistConfigurations)}
      configurations={allowlistConfigurations}
    />
  ),
  parameters: { msw: { handlers: guardInstalledHandlers } },
  play: async ({ canvasElement }) => {
    await expectSetupActions(canvasElement)
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Expand all' }))
    await expect(within(canvasElement).getAllByTestId('allowlist-rule')).toHaveLength(allowlistConfigurations.length)
  },
}

/** A removal is cancelled: one `invalidateRoot` with the root of the removal. */
export const CancelRemovalReview: Story = {
  render: () => (
    <CancelAllowlistFlow
      chainId={CHAIN_ID}
      safeAddress={EF_SAFE}
      guardAddress={POLICY_GUARD}
      change="removal"
      root={getConfigurationRoot(removalConfigurations)}
      configurations={removalConfigurations}
    />
  ),
  parameters: { msw: { handlers: guardInstalledHandlers } },
  play: async ({ canvasElement }) => {
    await expectSetupActions(canvasElement)
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Expand all' }))
    await expect(within(canvasElement).getAllByTestId('invalidated-root')).toHaveLength(1)
    await expect(within(canvasElement).getAllByTestId('allowlist-rule')).toHaveLength(removalConfigurations.length)
  },
}

/** The rules the server stored don't hash to the root of the edit: the review warns and lists no rules. */
export const CancelEditMismatchReview: Story = {
  render: () => (
    <CancelAllowlistFlow
      chainId={CHAIN_ID}
      safeAddress={EF_SAFE}
      guardAddress={POLICY_GUARD}
      change="edit"
      root={getConfigurationRoot(removalConfigurations)}
      configurations={allowlistConfigurations}
    />
  ),
  parameters: { msw: { handlers: guardInstalledHandlers } },
  play: async ({ canvasElement }) => {
    await expectSetupActions(canvasElement)
    await expect(within(canvasElement).getByTestId('allowlist-configuration-mismatch')).toBeVisible()
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Expand all' }))
    await expect(within(canvasElement).queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  },
}

/** The apply is already queued: the cancel takes its nonce, so only one of the two can be executed. */
export const CancelQueuedApplyReview: Story = {
  render: () => (
    <CancelAllowlistFlow
      chainId={CHAIN_ID}
      safeAddress={EF_SAFE}
      guardAddress={POLICY_GUARD}
      change="edit"
      root={getConfigurationRoot(allowlistConfigurations)}
      configurations={allowlistConfigurations}
      nonce={42}
    />
  ),
  parameters: { msw: { handlers: guardInstalledHandlers } },
  play: ({ canvasElement }) => expectSetupActions(canvasElement),
}

const QUEUED_SAFE_TX_HASH = id('queued-request')
const QUEUED_TX_ID = `multisig_${EF_SAFE}_${QUEUED_SAFE_TX_HASH}`
const QUEUED_AT = 1_781_300_000_000
const queuedRequest = createRequestConfigurationTx(POLICY_GUARD, getConfigurationRoot(allowlistConfigurations))
const queuedTxInfo: CustomTransactionInfo = {
  type: 'Custom',
  to: owner(POLICY_GUARD),
  dataSize: String((queuedRequest.data.length - 2) / 2),
  value: '0',
  isCancellation: false,
  methodName: 'requestConfiguration',
}

/** An edit of the Payments allowlist, queued with one of two signatures. */
const queuedTxSummary: Transaction = {
  id: QUEUED_TX_ID,
  timestamp: QUEUED_AT,
  txStatus: 'AWAITING_CONFIRMATIONS',
  txInfo: queuedTxInfo,
  executionInfo: {
    type: 'MULTISIG',
    nonce: 12,
    confirmationsRequired: 2,
    confirmationsSubmitted: 1,
    missingSigners: [owner(WALLET), owner(OWNERS[2])],
  },
}

const queuedTxDetails: TransactionDetails = {
  safeAddress: EF_SAFE,
  txId: QUEUED_TX_ID,
  txStatus: 'AWAITING_CONFIRMATIONS',
  txInfo: queuedTxInfo,
  txData: { hexData: queuedRequest.data, dataDecoded: null, to: owner(POLICY_GUARD), value: '0', operation: 0 },
  detailedExecutionInfo: {
    type: 'MULTISIG',
    submittedAt: QUEUED_AT,
    nonce: 12,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: ZERO_ADDRESS,
    fee: '0',
    payment: '0',
    refundReceiver: owner(ZERO_ADDRESS),
    safeTxHash: QUEUED_SAFE_TX_HASH,
    signers: OWNERS.map(owner),
    confirmationsRequired: 2,
    confirmations: [{ signer: owner(OWNERS[1]), signature: `0x${'1b'.repeat(65)}`, submittedAt: QUEUED_AT }],
    rejectors: [],
    trusted: true,
    proposer: owner(OWNERS[1]),
  },
}

const queuedTxDetailsHandler = http.get(/\/v1\/chains\/\d+\/transactions\/[^/]+$/, () =>
  HttpResponse.json(queuedTxDetails),
)

/** A queued edit opened from the allowlist panel: the requested rules from the server, beside the request they hash to. */
export const ConfirmQueuedReview: Story = {
  render: () => (
    <ConfirmAllowlistFlow
      chainId={CHAIN_ID}
      safeAddress={EF_SAFE}
      txSummary={queuedTxSummary}
      requestedConfigurations={allowlistConfigurations}
    />
  ),
  parameters: { msw: { handlers: [queuedTxDetailsHandler, ...guardInstalledHandlers] } },
  play: ({ canvasElement }) => expectSetupActions(canvasElement),
}

const storedRequestHandler = (status: number) =>
  http.get(/\/v1\/spaces\/[^/]+\/chains\/\d+\/safes\/0x[a-fA-F0-9]+\/policies\/requests\/0x[a-f0-9]+$/, () =>
    HttpResponse.json(
      { root: getConfigurationRoot(allowlistConfigurations), configurations: allowlistConfigurations },
      { status },
    ),
  )

const renderConfirmFromQueue = () => (
  <SafeScopeProvider initial={{ chainId: CHAIN_ID, safeAddress: EF_SAFE }}>
    <ConfirmTxFlow txSummary={queuedTxSummary} />
  </SafeScopeProvider>
)

/** The same queued edit confirmed from the transaction queue: the review reads the rules behind the root from the server. */
export const ConfirmFromQueueReview: Story = {
  render: renderConfirmFromQueue,
  parameters: { msw: { handlers: [storedRequestHandler(200), queuedTxDetailsHandler, ...guardInstalledHandlers] } },
  play: async ({ canvasElement }) => {
    await expectSetupActions(canvasElement)
    await userEvent.click(within(canvasElement).getByTestId('expande-all-btn'))
    await expect(await within(canvasElement).findAllByTestId('allowlist-rule')).toHaveLength(allowlistRowCount)
  },
}

/** The server stores no rules for the requested root, so the review says that it cannot show them. */
export const ConfirmFromQueueRulesUnavailable: Story = {
  render: renderConfirmFromQueue,
  parameters: { msw: { handlers: [storedRequestHandler(404), queuedTxDetailsHandler, ...guardInstalledHandlers] } },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByTestId('allowlist-configuration-unavailable', {}, LOAD),
    ).toBeInTheDocument()
  },
}

const MULTI_SEND_CALL_ONLY =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ZERO_ADDRESS
const firstSetup = createAllowlistSetupTxs({
  chainId: CHAIN_ID,
  safeAddress: EF_SAFE,
  guardAddress: POLICY_GUARD,
  guardState: { status: 'none' },
  configurations: allowlistConfigurations,
})
const firstSetupTx = new EthSafeTransaction({
  to: MULTI_SEND_CALL_ONLY,
  value: '0',
  data: new Interface(['function multiSend(bytes transactions)']).encodeFunctionData('multiSend', [
    encodeMultiSendData(firstSetup.txs.map((call) => ({ ...call, operation: OperationType.Call }))),
  ]),
  operation: OperationType.DelegateCall,
  safeTxGas: '0',
  baseGas: '0',
  gasPrice: '0',
  gasToken: ZERO_ADDRESS,
  refundReceiver: ZERO_ADDRESS,
  nonce: 12,
})

/** The calls of a first setup, each expanded: the three setter deletes and the rules configureImmediately sets, then the setters. */
export const TransactionCallsFirstSetup: Story = {
  render: () => (
    <SafeScopeProvider initial={{ chainId: CHAIN_ID, safeAddress: EF_SAFE }}>
      <AllowlistTransactionCalls safeTx={firstSetupTx} />
    </SafeScopeProvider>
  ),
  play: async ({ canvasElement }) => {
    await expectSetupActions(canvasElement)
    await userEvent.click(within(canvasElement).getByTestId('expande-all-btn'))
    await expect(await within(canvasElement).findAllByTestId('allowlist-rule')).toHaveLength(allowlistRowCount)
  },
}

const queuedSetupInfo: CustomTransactionInfo = {
  ...queuedTxInfo,
  to: owner(MULTI_SEND_CALL_ONLY),
  dataSize: String((firstSetupTx.data.data.length - 2) / 2),
  methodName: 'multiSend',
}
const queuedSetupSummary: Transaction = { ...queuedTxSummary, txInfo: queuedSetupInfo }
const queuedSetupDetails: TransactionDetails = {
  ...queuedTxDetails,
  txInfo: queuedSetupInfo,
  txData: {
    hexData: firstSetupTx.data.data,
    dataDecoded: null,
    to: owner(MULTI_SEND_CALL_ONLY),
    value: '0',
    operation: OperationType.DelegateCall,
    trustedDelegateCallTarget: true,
  },
}
const queuedSetupHandlers = [
  http.get(/\/v1\/chains\/\d+\/transactions\/[^/]+$/, () => HttpResponse.json(queuedSetupDetails)),
  ...safeShieldHandlers,
  ...handlers(),
]

const expectSetupDelay = async (canvasElement: HTMLElement) => {
  await expectSetupActions(canvasElement)
  await expect(await within(canvasElement).findByTestId('allowlist-setup-delay', {}, LOAD)).toHaveTextContent(
    'waits 1 day before it can be applied',
  )
}

/** A queued first setup opened from the allowlist panel: the next signer sees how long later changes wait. */
export const ConfirmQueuedSetupReview: Story = {
  render: () => <ConfirmAllowlistFlow chainId={CHAIN_ID} safeAddress={EF_SAFE} txSummary={queuedSetupSummary} />,
  parameters: { msw: { handlers: queuedSetupHandlers } },
  play: ({ canvasElement }) => expectSetupDelay(canvasElement),
}

/** The same queued setup confirmed from the transaction queue. */
export const ConfirmSetupFromQueueReview: Story = {
  render: () => (
    <SafeScopeProvider initial={{ chainId: CHAIN_ID, safeAddress: EF_SAFE }}>
      <ConfirmTxFlow txSummary={queuedSetupSummary} />
    </SafeScopeProvider>
  ),
  parameters: { msw: { handlers: queuedSetupHandlers } },
  play: ({ canvasElement }) => expectSetupDelay(canvasElement),
}
