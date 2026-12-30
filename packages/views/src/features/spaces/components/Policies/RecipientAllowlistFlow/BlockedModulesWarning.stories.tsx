import type { Meta, StoryObj } from '@storybook/react'
import AccountIdentity from '@/features/spaces/components/Policies/components/AccountIdentity/AccountIdentity'
import BlockedModulesWarning from './BlockedModulesWarning'

const MODULE = '0x2f55e8b20D0B9FEFA187AA7d00B6Cbe563605bF5'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/BlockedModulesWarning',
  component: BlockedModulesWarning,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-xl rounded-xl bg-card p-6">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
  args: { hasRecovery: true, spendingLimitSymbols: [], otherModules: null },
} satisfies Meta<typeof BlockedModulesWarning>

export default meta
type Story = StoryObj<typeof meta>

export const Recovery: Story = {}

export const AllKinds: Story = {
  args: { spendingLimitSymbols: ['USDC', 'DAI'], otherModules: <AccountIdentity address={MODULE} showCopyButton /> },
}
