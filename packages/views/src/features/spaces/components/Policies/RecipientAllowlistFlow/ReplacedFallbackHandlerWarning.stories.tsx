import type { Meta, StoryObj } from '@storybook/react'
import AccountIdentity from '@/features/spaces/components/Policies/components/AccountIdentity/AccountIdentity'
import ReplacedFallbackHandlerWarning from './ReplacedFallbackHandlerWarning'

const FALLBACK_HANDLER = '0x2f55e8b20D0B9FEFA187AA7d00B6Cbe563605bF5'

const linkedIdentity = (
  <AccountIdentity
    address={FALLBACK_HANDLER}
    href={`https://sepolia.etherscan.io/address/${FALLBACK_HANDLER}`}
    showCopyButton
  />
)

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/ReplacedFallbackHandlerWarning',
  component: ReplacedFallbackHandlerWarning,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-xl rounded-xl bg-card p-6">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
  args: { replacedBy: 'setup', identity: linkedIdentity },
} satisfies Meta<typeof ReplacedFallbackHandlerWarning>

export default meta
type Story = StoryObj<typeof meta>

export const Setup: Story = {}

export const GuardRemoval: Story = { args: { replacedBy: 'guardRemoval' } }

/** The chain is not loaded yet or has no block explorer, so the address is plain text. */
export const WithoutExplorerLink: Story = {
  args: { identity: <AccountIdentity address={FALLBACK_HANDLER} showCopyButton /> },
}
