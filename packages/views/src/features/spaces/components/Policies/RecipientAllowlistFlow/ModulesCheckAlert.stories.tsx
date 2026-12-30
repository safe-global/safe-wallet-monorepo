import type { Meta, StoryObj } from '@storybook/react'
import ModulesCheckAlert from './ModulesCheckAlert'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/ModulesCheckAlert',
  component: ModulesCheckAlert,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: { isError: false, onRetry: () => {} },
} satisfies Meta<typeof ModulesCheckAlert>

export default meta
type Story = StoryObj<typeof meta>

export const Loading: Story = {}

export const LoadError: Story = { args: { isError: true } }
