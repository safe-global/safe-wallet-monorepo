import { useMemo, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse } from 'msw'
import { faker } from '@faker-js/faker'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'
import type { Erc20TokenMetadata } from '@safe-global/store/gateway/AUTO_GENERATED/tokens'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import type { SafeScopeTarget } from '@safe-global/views/components/tx-flow/safe-scope/types'
import {
  createAllowlistEntry,
  createDefaultAllowlistValues,
  type AllowlistFormRecipient,
  type RecipientAllowlistFormValues,
} from '../types'
import { EditModeProvider } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import {
  RECIPIENTS_SEARCH_PLACEHOLDER,
  SPENDING_LIMIT_TOKENS_GROUP_LABEL,
  TOKENS_SEARCH_PLACEHOLDER,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import GuardStatusBanner, {
  type GuardStatus,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/GuardStatusBanner'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { PolicyGuardState } from '@/features/policy-guard/public/types'
import { useAllowlistCapacity } from '../hooks/useAllowlistCapacity'
import useHeldTokenAddresses from '../hooks/useHeldTokenAddresses'
import { toSpendingLimitTokenOption } from '../utils/spendingLimitTokens'
import RecipientAllowlistForm, { type RecipientAllowlistFormProps } from './RecipientAllowlistForm'

/** `SAFE_ADDRESSES.efSafe` in config/test/msw/fixtures. */
const EF_SAFE = '0x9fC3dc011b461664c835F2527fffb1169b3C213e'
const NICOLE = '0x8675B754342754A30A2AeF474D114d8460bca19b'
const DEV = '0x1F2504De05f5167650bE5B28c472601Be434b60A'
const LOCAL_CONTACT = '0x6B175474E89094C44Da98b954EedeAC495271d0F'
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
const USDT = '0xdAC17F958D2ee523a2206206994597C13D831ec7'
const FOREIGN_GUARD = '0x4784e9bF408F649D04A0a3294e87B0c74C5A3020'

const efSafeTarget: SafeScopeTarget = { chainId: '1', safeAddress: EF_SAFE }
const account = { chainId: '1', address: EF_SAFE, label: 'Treasury' }

const TOKENS_ROUTE = /\/v1\/chains\/\d+\/tokens(\?|$)/
const popularTokens: Erc20TokenMetadata[] = [
  { address: USDT, symbol: 'USDT', name: 'Tether USD', decimals: 6, logoUri: '', trusted: true, type: 'ERC20' },
]
const popularTokensHandler = http.get(TOKENS_ROUTE, () => HttpResponse.json(popularTokens))

const spaceContact = (name: string, address: string) => ({
  name,
  address,
  chainIds: ['1'],
  createdBy: '',
  createdByUserId: 1,
  lastUpdatedBy: '',
  lastUpdatedByUserId: 1,
  createdAt: '',
  updatedAt: '',
})

const spaceContacts = [spaceContact('Nicole', NICOLE), spaceContact('Dev', DEV)]
const spaceAddressBookHandler = http.get(/\/v1\/spaces\/[^/]+\/address-book$/, () =>
  HttpResponse.json({ spaceUuid: '1', data: spaceContacts }),
)

const nicole: AllowlistFormRecipient = { address: NICOLE, name: 'Nicole', fromAddressBook: true }
const dev: AllowlistFormRecipient = { address: DEV, name: 'Dev', fromAddressBook: true }
const coldStorage: AllowlistFormRecipient = { address: LOCAL_CONTACT, name: 'Cold storage', fromAddressBook: true }

const usdcCard = (recipients: AllowlistFormRecipient[] = []) =>
  createAllowlistEntry({ address: USDC, symbol: 'USDC' }, recipients)

/** USDC to two contacts, USDT to cold storage only: each token has its own recipients. */
const filledValues: RecipientAllowlistFormValues = {
  entries: [usdcCard([nicole, dev]), createAllowlistEntry({ address: USDT, symbol: 'USDT' }, [coldStorage])],
}

faker.seed(3079)
const manyRecipients: AllowlistFormRecipient[] = Array.from({ length: 20 }, (_, index) => ({
  address: faker.finance.ethereumAddress(),
  name: index % 2 === 0 ? faker.person.firstName() : undefined,
}))
const manyCards: RecipientAllowlistFormValues = {
  entries: [
    usdcCard(manyRecipients),
    ...Array.from({ length: 4 }, (_, index) =>
      createAllowlistEntry(
        { address: faker.finance.ethereumAddress(), symbol: faker.finance.currencyCode() },
        manyRecipients.slice(0, index + 1),
      ),
    ),
  ],
}

const ethCard = (recipientCount: number) =>
  createAllowlistEntry(
    { address: ZERO_ADDRESS, symbol: 'ETH' },
    Array.from({ length: recipientCount }, () => ({ address: faker.finance.ethereumAddress() })),
  )

const FIRST_SETUP: PolicyGuardState = { status: 'none' }
/** A network with the policy guard, whose limits the form shows. */
const capacityTarget = { chainId: '11155111', safeAddress: EF_SAFE }

const NO_SPENDING_LIMIT_TOKENS: PolicyTokenInfo[] = []
const usdcLimit: PolicyTokenInfo = { address: USDC, symbol: 'USDC', decimals: 6, logoUri: null }

type StoryProps = {
  initialValues?: RecipientAllowlistFormValues
  hasAccount?: boolean
  showSections?: boolean
  guard?: GuardStatus
  /** The tokens of the Safe's spending limits. */
  spendingLimitTokens?: PolicyTokenInfo[]
}

const StatefulForm = ({
  initialValues = createDefaultAllowlistValues(),
  hasAccount = true,
  showSections = true,
  guard,
  spendingLimitTokens = NO_SPENDING_LIMIT_TOKENS,
}: StoryProps) => {
  const [values, setValues] = useState(initialValues)

  return (
    <SafeScopeProvider initial={hasAccount ? efSafeTarget : undefined}>
      <ScopedForm
        values={values}
        onChange={setValues}
        hasAccount={hasAccount}
        showSections={showSections}
        spendingLimitTokens={spendingLimitTokens}
      >
        {guard && <GuardStatusBanner guard={guard} safeName={account.label} />}
      </ScopedForm>
    </SafeScopeProvider>
  )
}

/** Reads the held tokens inside the scope, as CreateStep does. */
const ScopedForm = ({
  hasAccount,
  spendingLimitTokens,
  ...props
}: Omit<RecipientAllowlistFormProps, 'heldTokens' | 'spendingLimits' | 'account' | 'capacity'> & {
  hasAccount: boolean
  spendingLimitTokens: PolicyTokenInfo[]
}) => {
  const extraTokens = useMemo(() => spendingLimitTokens.map(toSpendingLimitTokenOption), [spendingLimitTokens])
  const heldTokens = useHeldTokenAddresses(extraTokens)
  const capacity = useAllowlistCapacity(props.values, { target: capacityTarget, guardState: FIRST_SETUP })
  const spendingLimits = { tokens: spendingLimitTokens, isLoading: false, isError: false, refetch: () => {} }
  return (
    <RecipientAllowlistForm
      {...props}
      heldTokens={heldTokens}
      spendingLimits={spendingLimits}
      capacity={capacity}
      account={hasAccount ? account : undefined}
    />
  )
}

const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'connected',
  shadcn: true,
  authenticated: true,
  query: { spaceId: '1' },
  store: { addressBook: { '1': { [LOCAL_CONTACT]: 'Cold storage' } } },
})

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistForm',
  component: StatefulForm,
  parameters: {
    layout: 'centered',
    ...setup.parameters,
    msw: { handlers: [popularTokensHandler, spaceAddressBookHandler, ...setup.handlers] },
  },
  decorators: [
    setup.decorator,
    (Story) => (
      <div className="w-[577px]">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
} satisfies Meta<typeof StatefulForm>

export default meta
type Story = StoryObj<typeof meta>

/** Nothing picked yet: one card with the token search, and the recipient search disabled until a token is picked. */
export const CreateEmpty: Story = {}

const openSearch = async (canvasElement: HTMLElement, name: string) => {
  const field = await within(canvasElement).findByRole('combobox', { name }, { timeout: 30000 })
  await waitFor(() => expect(field).toBeEnabled(), { timeout: 30000 })
  await userEvent.click(field)
  return field
}

/** The token search focused: the Safe's tokens and the popular ones, to pick one for the card. */
export const CreatePickingTokens: Story = {
  play: async ({ canvasElement }) => {
    await openSearch(canvasElement, TOKENS_SEARCH_PLACEHOLDER)
    await expect(await screen.findByRole('option', { name: /USDT/ }, { timeout: 30000 })).toBeVisible()
  },
}

/** The Safe has a spending limit on USDC: the token search lists it first, marked. */
export const CreateWithSpendingLimits: Story = {
  args: { spendingLimitTokens: [usdcLimit] },
  play: async ({ canvasElement }) => {
    await openSearch(canvasElement, TOKENS_SEARCH_PLACEHOLDER)
    await expect(await screen.findByText(SPENDING_LIMIT_TOKENS_GROUP_LABEL, {}, { timeout: 30000 })).toBeVisible()
  },
}

/** USDC, the token of a spending limit, picked in its card: the chip keeps the mark. */
export const CreateSpendingLimitTokenPicked: Story = {
  args: { spendingLimitTokens: [usdcLimit], initialValues: { entries: [usdcCard()] } },
}

/** USDC in the first card: the second card's token search no longer offers it. */
export const CreateSecondCard: Story = {
  args: { initialValues: { entries: [usdcCard([nicole]), createAllowlistEntry()] } },
  play: async ({ canvasElement }) => {
    await openSearch(canvasElement, TOKENS_SEARCH_PLACEHOLDER)
    await expect(await screen.findByRole('option', { name: /USDT/ }, { timeout: 30000 })).toBeVisible()
  },
}

/** The USDC card's recipient search focused: the Workspace's contacts, then the local ones, each under its header. */
export const CreatePickingRecipients: Story = {
  args: { initialValues: { entries: [usdcCard()] } },
  play: async ({ canvasElement }) => {
    await openSearch(canvasElement, RECIPIENTS_SEARCH_PLACEHOLDER)
    await expect(await screen.findByRole('option', { name: /Nicole/ }, { timeout: 30000 })).toBeVisible()
  },
}

/** An address no contact has, pasted: offered as a new recipient. */
export const CreatePastedRecipient: Story = {
  args: { initialValues: { entries: [usdcCard()] } },
  play: async ({ canvasElement }) => {
    await openSearch(canvasElement, RECIPIENTS_SEARCH_PLACEHOLDER)
    await userEvent.paste(faker.finance.ethereumAddress())
    await expect(await screen.findByRole('option', { name: /New recipient/ })).toBeVisible()
  },
}

/** The Safe's own address, pasted: its error instead of an option. */
export const CreatePastedInvalidRecipient: Story = {
  args: { initialValues: { entries: [usdcCard()] } },
  play: async ({ canvasElement }) => {
    await openSearch(canvasElement, RECIPIENTS_SEARCH_PLACEHOLDER)
    await userEvent.paste(EF_SAFE)
    await expect(await screen.findByRole('alert')).toBeVisible()
  },
}

/** Two cards, each token with its own recipients, and the remove button on each. */
export const CreateFilled: Story = {
  args: { initialValues: filledValues },
}

/** Five cards, the first with twenty recipients. */
export const CreateFiveTokensTwentyRecipients: Story = {
  args: { initialValues: manyCards },
}

/** A first setup at its limit: nothing more can be added, and a recipient can still be taken out. */
export const CreateAtLimit: Story = {
  args: { initialValues: { entries: [ethCard(93)] } },
}

/** ETH takes no more recipients, but the USDC card does. */
export const CreateRecipientsAtLimit: Story = {
  args: { initialValues: { entries: [ethCard(92), usdcCard([nicole, dev])] } },
}

/** A first setup above its limit: the error says what to remove. */
export const CreateAboveLimit: Story = {
  args: { initialValues: { entries: [ethCard(94)] } },
}

/** Editing: a card per live token, its recipients as chips, under the edit summary. */
export const Edit: Story = {
  args: { initialValues: filledValues },
  decorators: [
    (Story) => (
      <EditModeProvider>
        <Story />
      </EditModeProvider>
    ),
  ],
}

/** The guard is not in a state that allows an allowlist: the sections are hidden and the banner explains why. */
export const GuardBlocked: Story = {
  args: {
    showSections: false,
    guard: { status: 'unknown', foreignGuards: [{ slot: 'transaction', address: FOREIGN_GUARD }] },
  },
}

export const NoSafeSelected: Story = {
  args: { hasAccount: false },
}
