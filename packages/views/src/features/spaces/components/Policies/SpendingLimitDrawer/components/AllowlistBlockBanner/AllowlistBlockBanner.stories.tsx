import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import AllowlistBlockBanner from './AllowlistBlockBanner'

const meta = {
  title: 'Features/Spaces/Policies/SpendingLimitDrawer/components/AllowlistBlockBanner',
  component: AllowlistBlockBanner,
  parameters: { layout: 'centered' },
  decorators: [(Story) => <div className="w-[400px]">{Story()}</div>],
  args: { onOpenAllowlist: fn() },
} satisfies Meta<typeof AllowlistBlockBanner>

export default meta
type Story = StoryObj<typeof meta>

/** The allowlist leaves out every token of the spending limit. */
export const Blocked: Story = {
  args: { blocksAll: true, tokens: 'USDC and DAI' },
}

/** The allowlist leaves out some of its tokens; the others still work. */
export const PartiallyBlocked: Story = {
  args: { blocksAll: false, tokens: 'DAI' },
}
