import type { Meta, StoryObj } from '@storybook/react'
import ShortAddress from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ShortAddress'
import PolicyConfigurationsReview from './PolicyConfigurationsReview'
import type { ConfigurationChange, ReviewRecipient, ReviewConfiguration } from './types'

const icon = <span className="block size-6 rounded-full bg-muted-foreground/20" aria-hidden />

const contractData = <p className="text-xs">target, selector, operation, policy and data of the rule</p>

const recipient = (name: string, address: string, change?: ConfigurationChange): ReviewRecipient => ({
  address,
  change,
  identity: (
    <span className="flex min-w-0 flex-col text-sm font-medium">
      <span className="truncate">{name}</span>
      <ShortAddress address={address} />
    </span>
  ),
})

const USDC = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'
const DAI = '0x6B175474E89094C44Da98b954EedeAC495271d0F'
const PAYROLL = '0x8675B754342754A30A2AeF474D114d8460bca19b'
const COLD_STORAGE = '0x1F2504De05f5167650bE5B28c472601Be434b60A'
const CONTRACTOR = '0x52908400098527886E0F7030069857D2E4169EE7'

const configurations = (titles: [string, string][], change: ConfigurationChange): ReviewConfiguration[] =>
  titles.map(([title, description]) => ({ id: title, title, description, change, contractData }))

const SIGNER_ACTIONS: [string, string][] = [
  ['Batched transactions', 'MultiSendCallOnly'],
  ['Reject transactions', 'Lets the signers reject a queued transaction.'],
]
const FALLBACK: [string, string][] = [['Block everything else', 'Any address']]

const meta = {
  title: 'Features/Spaces/Policies/PolicyConfigurationsReview',
  component: PolicyConfigurationsReview,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-[432px]">
        <Story />
      </div>
    ),
  ],
  args: { transfers: [], signerActions: [], everythingElse: [], otherConfigurations: [], removedConfigurations: [] },
} satisfies Meta<typeof PolicyConfigurationsReview>

export default meta
type Story = StoryObj<typeof meta>

/** A first setup: every configuration is added, and the setter configurations it clears stay closed with the removed configurations. */
export const FirstSetup: Story = {
  args: {
    transfers: [
      {
        id: 'usdc',
        address: USDC,
        symbol: 'USDC',
        icon,
        recipients: [recipient('Payroll', PAYROLL, 'added'), recipient('Cold storage', COLD_STORAGE, 'added')],
        contractData,
      },
    ],
    signerActions: configurations(SIGNER_ACTIONS, 'added'),
    everythingElse: configurations(FALLBACK, 'added'),
    removedConfigurations: configurations([['This Safe account', 'None, the rule is deleted']], 'removed'),
  },
}

/** An edit carries only what it changes: the recipients it adds and removes, and a token it takes off. */
export const Edit: Story = {
  args: {
    transfers: [
      {
        id: 'usdc',
        address: USDC,
        symbol: 'USDC',
        icon,
        recipients: [recipient('Contractor', CONTRACTOR, 'added'), recipient('Cold storage', COLD_STORAGE, 'removed')],
        contractData,
      },
      {
        id: 'dai',
        address: DAI,
        symbol: 'DAI',
        icon,
        change: 'removed',
        recipients: [recipient('Payroll', PAYROLL, 'removed')],
        contractData,
      },
    ],
  },
}

/** A removal takes every token off and lets the signers take the guard off. */
export const Removal: Story = {
  args: {
    transfers: [
      {
        id: 'usdc',
        address: USDC,
        symbol: 'USDC',
        icon,
        change: 'removed',
        recipients: [recipient('Payroll', PAYROLL, 'removed')],
        contractData,
      },
    ],
    signerActions: configurations([['Always allowed', 'This Safe account']], 'added'),
  },
}

/** A policy the app does not know is listed on its own, never with the removed configurations. */
export const UnknownPolicy: Story = {
  args: { otherConfigurations: configurations([['Other policy', '0x5290...9EE7']], 'added') },
}
