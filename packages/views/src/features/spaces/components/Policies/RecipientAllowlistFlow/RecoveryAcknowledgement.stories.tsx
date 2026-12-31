import type { Meta, StoryObj } from '@storybook/react'
import RecoveryAcknowledgement from './RecoveryAcknowledgement'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/RecoveryAcknowledgement',
  component: RecoveryAcknowledgement,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: { isError: false, onRetry: () => {}, isAcknowledged: false, onAcknowledgedChange: () => {} },
} satisfies Meta<typeof RecoveryAcknowledgement>

export default meta
type Story = StoryObj<typeof meta>

export const BlocksRecovery: Story = { args: { hasRecovery: true } }

export const Loading: Story = {}

export const LoadError: Story = { args: { isError: true } }
