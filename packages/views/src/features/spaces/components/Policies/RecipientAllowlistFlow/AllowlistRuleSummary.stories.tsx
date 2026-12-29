import type { Meta, StoryObj } from '@storybook/react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Typography } from '@safe-global/views/components/ui/typography'
import { CHANGE_BADGE } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/Summary/constants'
import AllowlistRuleSummary from './AllowlistRuleSummary'
import ShortAddress from './ShortAddress'

const icon = <span className="size-6 shrink-0 rounded-full bg-muted-foreground/20" aria-hidden />

const recipient = (name: string, address: string, change?: 'added' | 'removed') => (
  <div key={address} className="flex min-w-0 items-center gap-2 text-sm font-medium">
    {icon}
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="truncate">{name}</span>
      <ShortAddress address={address} />
    </span>
    {change && <Badge variant={CHANGE_BADGE[change].variant}>{CHANGE_BADGE[change].label}</Badge>}
  </div>
)

const token = (
  <span className="flex items-center gap-2">
    {icon}
    <span className="flex min-w-0 flex-col items-start gap-1">
      <Typography variant="paragraph-small-medium" className="leading-none">
        USDC
      </Typography>
      <ShortAddress address="0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238" />
    </span>
  </span>
)

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/AllowlistRuleSummary',
  component: AllowlistRuleSummary,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-[545px]">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
  args: {
    token,
    recipientCount: 2,
    children: (
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        {recipient('Payroll', '0x8675B754342754A30A2AeF474D114d8460bca19b')}
        {recipient('Cold storage', '0x1F2504De05f5167650bE5B28c472601Be434b60A')}
      </div>
    ),
  },
} satisfies Meta<typeof AllowlistRuleSummary>

export default meta
type Story = StoryObj<typeof meta>

/** A first setup: the token and the two recipients it can be sent to. */
export const Setup: Story = {}

/** An edit: one recipient added to the token, one taken off it. */
export const Edit: Story = {
  args: {
    children: (
      <div className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-8 gap-y-3">
        {recipient('Payroll', '0x8675B754342754A30A2AeF474D114d8460bca19b')}
        {recipient('Contractor', '0x6B175474E89094C44Da98b954EedeAC495271d0F', 'added')}
        {recipient('Cold storage', '0x1F2504De05f5167650bE5B28c472601Be434b60A', 'removed')}
      </div>
    ),
  },
}
