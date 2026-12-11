import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import CancelChangeAction from './CancelChangeAction'

const meta = {
  title: 'Features/Spaces/Policies/AllowlistDrawer/CancelChangeAction',
  component: CancelChangeAction,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="flex w-[400px] flex-col gap-2">
        <Story />
      </div>
    ),
  ],
  args: { label: 'Cancel edit', onClick: fn() },
} satisfies Meta<typeof CancelChangeAction>

export default meta

type Story = StoryObj<typeof meta>

export const CancelEdit: Story = {}

export const CancelRemoval: Story = { args: { label: 'Cancel removal' } }

export const NotASigner: Story = {
  args: { disabled: true, hint: 'Only signers and proposers of this Safe account can cancel the edit.' },
}

export const PlanWithoutPolicies: Story = {
  args: { disabled: true, hint: 'Upgrade to Business to cancel the edit.' },
}

export const DisabledWithoutHint: Story = { args: { disabled: true } }

export const NoWallet: Story = {
  args: { label: 'Connect wallet', hint: 'Connect a signer or proposer wallet to cancel the edit.' },
}
