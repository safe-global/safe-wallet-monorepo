import type { Meta, StoryObj } from '@storybook/react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { CHANGE_BADGE } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/Summary/constants'
import ShortAddress from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ShortAddress'
import TokenRecipientsIsland, { IslandRecipient } from './TokenRecipientsIsland'

const USDC_ADDRESS = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'

const icon = <span className="block size-6 rounded-full bg-muted-foreground/20" aria-hidden />

const badge = (change: 'added' | 'removed') => (
  <Badge variant={CHANGE_BADGE[change].variant} className="w-20 justify-center">
    {CHANGE_BADGE[change].label}
  </Badge>
)

const identity = (name: string, address: string) => (
  <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
    {icon}
    <span className="flex min-w-0 flex-col">
      <span className="truncate">{name}</span>
      <ShortAddress address={address} />
    </span>
  </span>
)

const meta = {
  title: 'Features/Spaces/Policies/AllowlistDrawer/TokenRecipientsIsland',
  component: TokenRecipientsIsland,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-[420px]">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
  args: {
    icon,
    symbol: 'USDC',
    children: (
      <>
        <IslandRecipient>{identity('Payroll', '0x8675B754342754A30A2AeF474D114d8460bca19b')}</IslandRecipient>
        <IslandRecipient>{identity('Cold storage', '0x1F2504De05f5167650bE5B28c472601Be434b60A')}</IslandRecipient>
      </>
    ),
  },
} satisfies Meta<typeof TokenRecipientsIsland>

export default meta
type Story = StoryObj<typeof meta>

/** A token of the rules in force and the recipients it can be sent to. */
export const InForce: Story = {}

/** The side panel: the token as the card's title, over a divider and its counted recipients. */
export const WithContractAddress: Story = {
  args: {
    shortAddressValue: <ShortAddress address={USDC_ADDRESS} />,
    isTitled: true,
    recipientsLabel: 'Allowed recipients (2)',
  },
}

/** An edit adds one recipient to the token and takes another off it. */
export const Edited: Story = {
  args: {
    children: (
      <>
        <IslandRecipient>{identity('Payroll', '0x8675B754342754A30A2AeF474D114d8460bca19b')}</IslandRecipient>
        <IslandRecipient badge={badge('added')}>
          {identity('Contractor', '0x6B175474E89094C44Da98b954EedeAC495271d0F')}
        </IslandRecipient>
        <IslandRecipient badge={badge('removed')} isRemoved>
          {identity('Cold storage', '0x1F2504De05f5167650bE5B28c472601Be434b60A')}
        </IslandRecipient>
      </>
    ),
  },
}

/** A removal takes the token off with every recipient. */
export const Removed: Story = {
  args: {
    badge: badge('removed'),
    shortAddressValue: <ShortAddress address={USDC_ADDRESS} />,
    isRemoved: true,
    isTitled: true,
    children: (
      <IslandRecipient badge={badge('removed')} isRemoved>
        {identity('Payroll', '0x8675B754342754A30A2AeF474D114d8460bca19b')}
      </IslandRecipient>
    ),
  },
}
