import type { Meta, StoryObj } from '@storybook/react'
import RecoveryBlockedWarning from './RecoveryBlockedWarning'
import RecoveryCheck from './RecoveryCheck'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/RecoveryCheck',
  component: RecoveryCheck,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: { isError: false, onRetry: () => {}, children: <RecoveryBlockedWarning /> },
} satisfies Meta<typeof RecoveryCheck>

export default meta
type Story = StoryObj<typeof meta>

export const BlocksRecovery: Story = { args: { blocksRecovery: true } }

export const Loading: Story = {}

export const LoadError: Story = { args: { isError: true } }
