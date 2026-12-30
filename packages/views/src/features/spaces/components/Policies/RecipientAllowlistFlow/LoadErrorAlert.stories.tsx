import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { MODULES_LOAD_ERROR_TEXT } from './constants'
import LoadErrorAlert from './LoadErrorAlert'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/LoadErrorAlert',
  component: LoadErrorAlert,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: { message: MODULES_LOAD_ERROR_TEXT, onRetry: fn(), 'data-testid': 'allowlist-modules-error' },
} satisfies Meta<typeof LoadErrorAlert>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
